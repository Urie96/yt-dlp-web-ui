package task

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"os/exec"
	"path/filepath"
	"regexp"
	"sync"
	"time"

	"github.com/robfig/cron/v3"
	"github.com/urie96/yt-dlp-web-ui/config"
	"github.com/urie96/yt-dlp-web-ui/internal/downloaders"
	"github.com/urie96/yt-dlp-web-ui/internal/kv"
	"github.com/urie96/yt-dlp-web-ui/internal/queue"
	"github.com/urie96/yt-dlp-web-ui/subscription/domain"
)

// minimum delay between two runs of the same subscription: a failing check
// (bot check, network hiccup, dead url, ...) must not spin the run loop
const minDelay = time.Minute

type TaskRunner interface {
	Submit(subscription *domain.Subscription) error
	Spawner(ctx context.Context)
	StopTask(id string) error
	Recoverer()
}

type monitorTask struct {
	done     chan struct{}
	stopOnce sync.Once
	Schedule cron.Schedule

	Subscription *domain.Subscription
}

// stop is idempotent: StopTask and shutdown may both stop the same task.
func (m *monitorTask) stop() {
	m.stopOnce.Do(func() { close(m.done) })
}

type CronTaskRunner struct {
	mq *queue.MessageQueue
	db *kv.Store

	// guards running, which is written by Submit/run and read by StopTask
	mu      sync.Mutex
	running map[string]*monitorTask

	ctx    context.Context
	cancel context.CancelFunc
}

func NewCronTaskRunner(mq *queue.MessageQueue, db *kv.Store) TaskRunner {
	ctx, cancel := context.WithCancel(context.Background())

	return &CronTaskRunner{
		mq:      mq,
		db:      db,
		running: make(map[string]*monitorTask),
		ctx:     ctx,
		cancel:  cancel,
	}
}

var argsSplitterRe = regexp.MustCompile(`(?mi)[^\s"']+|"([^"]*)"|'([^']*)'`)

// Submit schedules a subscription. Submitting an already running subscription
// (same id) replaces it: the previous run loop is stopped before the new one
// starts, so a changed cron expression or params take effect immediately.
func (t *CronTaskRunner) Submit(subscription *domain.Subscription) error {
	if subscription == nil {
		return errors.New("nil subscription")
	}
	if subscription.Id == "" {
		return errors.New("subscription has no id")
	}

	schedule, err := cron.ParseStandard(subscription.CronExpr)
	if err != nil {
		return err
	}

	// copy: the caller (an http handler) owns its struct
	sub := *subscription
	job := &monitorTask{
		done:         make(chan struct{}),
		Schedule:     schedule,
		Subscription: &sub,
	}

	t.mu.Lock()
	if previous, ok := t.running[sub.Id]; ok {
		previous.stop()
	}
	t.running[sub.Id] = job
	t.mu.Unlock()

	go t.run(job)

	return nil
}

// Spawner blocks until the server is shutting down, then stops every task.
func (t *CronTaskRunner) Spawner(ctx context.Context) {
	<-ctx.Done()
	slog.Info("stopping subscription tasks")

	t.mu.Lock()
	tasks := t.running
	t.running = make(map[string]*monitorTask)
	t.mu.Unlock()

	for _, job := range tasks {
		job.stop()
	}

	t.cancel()
}

// StopTask stops a scheduled job. It is a no-op if the id is unknown, so it can
// be called regardless of whether the task was ever started.
func (t *CronTaskRunner) StopTask(id string) error {
	t.mu.Lock()
	job, ok := t.running[id]
	delete(t.running, id)
	t.mu.Unlock()

	if !ok {
		return nil
	}

	job.stop()

	return nil
}

// run is the lifecycle of a single subscription: fetch, wait for the next cron
// tick, repeat, until the task is stopped or the runner is shut down.
func (t *CronTaskRunner) run(job *monitorTask) {
	defer func() {
		t.mu.Lock()
		// only drop the entry if it still points at this job: it may have been
		// replaced by a resubmission or already removed by StopTask
		if current, ok := t.running[job.Subscription.Id]; ok && current == job {
			delete(t.running, job.Subscription.Id)
		}
		t.mu.Unlock()
	}()

	ctx, cancel := context.WithCancel(t.ctx)
	defer cancel()

	// cancel the in-flight yt-dlp process as soon as the task is stopped
	go func() {
		select {
		case <-job.done:
			cancel()
		case <-ctx.Done():
		}
	}()

	for {
		delay := t.fetcher(ctx, job)
		if delay < minDelay {
			delay = minDelay
		}

		select {
		case <-ctx.Done():
			return
		case <-time.After(delay):
		}
	}
}

// Perform the retrieval of the latest video of the channel.
// Returns a time.Duration containing the amount of time to the next schedule.
func (t *CronTaskRunner) fetcher(ctx context.Context, job *monitorTask) time.Duration {
	sub := job.Subscription

	nextSchedule := time.Until(job.Schedule.Next(time.Now()))

	slog.Info("fetching latest video for channel",
		slog.String("id", sub.Id),
		slog.String("channel", sub.URL),
	)

	cmd := exec.CommandContext(
		ctx,
		config.Instance().Paths.DownloaderPath,
		"-I1",
		"--flat-playlist",
		"--print", "webpage_url",
		sub.URL,
	)

	stdout, err := cmd.Output()
	if err != nil {
		if ctx.Err() != nil {
			// stopped while fetching, do not report it as a failure
			return 0
		}

		slog.Error("failed fetching the latest video",
			slog.String("id", sub.Id),
			slog.String("url", sub.URL),
			slog.Any("err", err),
		)

		return nextSchedule
	}

	latestVideoURL := string(bytes.Trim(stdout, "\n"))
	if latestVideoURL == "" {
		slog.Warn("no video returned by the channel",
			slog.String("id", sub.Id),
			slog.String("url", sub.URL),
		)

		return nextSchedule
	}

	// if the download exists there's no point in sending it into the message queue
	exists, err := downloadExists(ctx, latestVideoURL)
	if err != nil && ctx.Err() == nil {
		slog.Warn("cannot check the download archive, assuming a new download",
			slog.String("id", sub.Id),
			slog.String("url", latestVideoURL),
			slog.Any("err", err),
		)
	}

	if exists && err == nil {
		slog.Debug("nothing new for channel",
			slog.String("id", sub.Id),
			slog.String("url", latestVideoURL),
		)

		return nextSchedule
	}

	// TODO: autoremove hook
	d := downloaders.NewGenericDownload(
		latestVideoURL,
		append(
			argsSplitterRe.FindAllString(sub.Params, -1),
			[]string{
				"--break-on-existing",
				"--download-archive",
				filepath.Join(config.Instance().Dir(), "archive.txt"),
			}...),
	)

	t.db.Set(d)     // give it an id
	t.mq.Publish(d) // send it to the message queue waiting to be processed

	slog.Info("cron task runner next schedule",
		slog.String("id", sub.Id),
		slog.String("url", sub.URL),
		slog.Any("duration", nextSchedule),
	)

	return nextSchedule
}

func (t *CronTaskRunner) Recoverer() {
	panic("unimplemented")
}
