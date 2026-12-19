package queue

import (
	"context"
	"errors"
	"log/slog"

	"github.com/urie96/yt-dlp-web-ui/config"
	"github.com/urie96/yt-dlp-web-ui/internal"
	"github.com/urie96/yt-dlp-web-ui/internal/downloaders"
)

type MessageQueue struct {
	concurrency   int
	downloadQueue chan downloaders.Downloader
	ctx           context.Context
	cancel        context.CancelFunc
}

func NewMessageQueue() (*MessageQueue, error) {
	qs := config.Instance().Server.QueueSize
	if qs <= 0 {
		return nil, errors.New("invalid queue size")
	}

	ctx, cancel := context.WithCancel(context.Background())

	return &MessageQueue{
		concurrency:   qs,
		downloadQueue: make(chan downloaders.Downloader, qs*2),
		ctx:           ctx,
		cancel:        cancel,
	}, nil
}

// Publish download job
func (m *MessageQueue) Publish(d downloaders.Downloader) {
	d.SetPending(true)

	select {
	case m.downloadQueue <- d:
		slog.Info("published download", slog.String("id", d.GetId()))
	case <-m.ctx.Done():
		slog.Warn("queue stopped, dropping download", slog.String("id", d.GetId()))
	}
}

// Workers: download
func (m *MessageQueue) SetupConsumers() {
	// N parallel workers for downloadQueue
	for i := 1; i < m.concurrency+1; i++ {
		go m.downloadWorker(i)
	}
}

// Worker dei download
func (m *MessageQueue) downloadWorker(workerId int) {
	slog.Info("download worker spawned", slog.Int("worker", workerId))

	for {
		select {
		case <-m.ctx.Done():
			return
		case p := <-m.downloadQueue:
			if p == nil {
				continue
			}
			if p.IsCompleted() {
				continue
			}

			slog.Info("download worker starting download",
				slog.Int("worker", workerId),
				slog.String("id", p.GetId()),
			)

			// Metadata is emitted by yt-dlp itself through the progress and
			// postprocess templates, so no second concurrent -J probe is
			// needed (it caused extra load and intermittent SSL failures that
			// left tasks without title/thumbnail).
			if err := p.Start(); err != nil {
				slog.Error("download failed to start",
					slog.String("id", p.GetId()),
					slog.Any("err", err),
				)

				// never leave a task stuck in the pending state
				if p.Status().Progress.Status != internal.StatusErrored {
					p.SetProgress(internal.DownloadProgress{
						Status: internal.StatusErrored,
						Error:  err.Error(),
					})
				}
				p.SetPending(false)
				p.Complete()
			}
		}
	}
}

func (m *MessageQueue) Stop() {
	m.cancel()
	close(m.downloadQueue)
}
