package downloaders

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/google/uuid"
	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/config"
	"github.com/urie96/yt-dlp-web-ui/internal"
)

const downloadTemplate = `download:
{
	"eta":%(progress.eta)s,
	"percentage":"%(progress._percent_str)s",
	"speed":%(progress.speed)s,
	"total_bytes":%(progress.total_bytes|0)j,
	"total_bytes_estimate":%(progress.total_bytes_estimate|0)j,
	"downloaded_bytes":%(progress.downloaded_bytes|0)j,
	"title":%(info.title|"")j,
	"thumbnail":%(info.thumbnail|"")j,
	"filesize_approx":%(info.filesize_approx|0)j,
	"filesize":%(info.filesize|0)j,
	"resolution":%(info.resolution|"")j,
	"vcodec":%(info.vcodec|"")j,
	"acodec":%(info.acodec|"")j,
	"ext":%(info.ext|"")j,
	"original_url":%(info.original_url|"")j
}`

// filename not returning the correct extension after postprocess. The
// metadata fields are included here too: postprocess sees the final info dict
// even when no download progress tick happened (e.g. a cached file).
const postprocessTemplate = `postprocess:
{
	"filepath":"%(info.filepath)s",
	"title":%(info.title|"")j,
	"thumbnail":%(info.thumbnail|"")j,
	"filesize_approx":%(info.filesize_approx|0)j,
	"filesize":%(info.filesize|0)j,
	"resolution":%(info.resolution|"")j,
	"vcodec":%(info.vcodec|"")j,
	"acodec":%(info.acodec|"")j,
	"ext":%(info.ext|"")j,
	"original_url":%(info.original_url|"")j
}
`

type GenericDownloader struct {
	Params []string

	AutoRemove bool

	progress   internal.DownloadProgress
	progressMu sync.Mutex

	// output and params are mutated by Start while the state is being read by
	// the snapshot endpoint, they need their own lock
	output  internal.DownloadOutput
	stateMu sync.Mutex

	proc *os.Process

	logConsumer LogConsumer

	// embedded
	DownloaderBase
}

func NewGenericDownload(url string, params []string) Downloader {
	g := &GenericDownloader{
		logConsumer: NewJSONLogConsumer(),
	}
	// in base
	g.Id = uuid.NewString()
	g.URL = url
	g.Params = params
	g.Completed = false
	// Seed the metadata so the original page URL is always available even if
	// the extractor fails before reporting any metadata.
	g.Metadata = common.DownloadMetadata{
		URL:         url,
		OriginalURL: url,
		CreatedAt:   time.Now(),
	}

	return g
}

func (g *GenericDownloader) Start() error {
	g.SetPending(true)

	userParams, err := argsSanitizer(g.params())
	if err != nil {
		return err
	}

	// yt-dlp runs with the user's flags plus the ones this server always
	// passes. Only the former are kept in the snapshot, so a restored
	// download is sanitized and rebuilt from scratch instead of replaying a
	// command line that contains flags the sanitizer rejects.
	params := slices.Clone(userParams)

	// feed yt-dlp the cookies saved from the web UI, when available
	params = append(params, config.Instance().CookiesArgs()...)

	requested := g.outputSnapshot()
	out := internal.DownloadOutput{
		Path:          config.Instance().Paths.DownloadPath,
		Filename:      "%(title)s.%(ext)s",
		SavedFilePath: requested.SavedFilePath,
	}

	if requested.Path != "" {
		out.Path = requested.Path
	}

	if requested.Filename != "" {
		out.Filename = requested.Filename
	}

	buildFilename(&out)

	templateReplacer := strings.NewReplacer("\n", "", "\t", "", " ", "")

	baseParams := []string{
		strings.Split(g.URL, "?list")[0], //XXX: force no playlist
		"--newline",
		"--no-colors",
		"--no-playlist",
		"--progress-template",
		templateReplacer.Replace(downloadTemplate),
		"--progress-template",
		templateReplacer.Replace(postprocessTemplate),
		"--js-runtimes",
		config.Instance().Paths.JSRuntimePath,
		"--remote-components",
		"ejs:github",
	}

	// if user asked to manually override the output path...
	if !(slices.Contains(params, "-P") || slices.Contains(params, "--paths")) {
		outputPath := filepath.Join(out.Path, out.Filename)

		rel, err := filepath.Rel(config.Instance().Paths.DownloadPath, outputPath)
		if err != nil {
			return err
		}
		if strings.HasPrefix(rel, "..") {
			return errors.New(ErrIsNotSubPath)
		}

		params = append(params, "-o", outputPath)
	}

	params = append(baseParams, params...)
	params = append(params, "--no-exec")

	g.setState(out, userParams)

	slog.Info("requesting download", slog.String("url", g.URL), slog.Any("params", params))

	ctx, cancel := context.WithCancel(context.Background())

	cmd := exec.CommandContext(ctx, config.Instance().Paths.DownloaderPath, params...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		slog.Error("failed to get a stdout pipe", slog.String("err", err.Error()))
		panic(err)
	}

	stderr, err := cmd.StderrPipe()
	if err != nil {
		slog.Error("failed to get a stderr pipe", slog.String("err", err.Error()))
		panic(err)
	}

	if err := cmd.Start(); err != nil {
		slog.Error("failed to start yt-dlp process", slog.String("err", err.Error()))
		panic(err)
	}

	g.proc = cmd.Process

	logs := make(chan []byte, 16)
	logsDone := make(chan struct{})
	go func() {
		produceLogs(stdout, logs)
		close(logs)
	}()
	go func() {
		consumeLogs(ctx, logs, g.logConsumer, g)
		close(logsDone)
	}()

	// yt-dlp reports fatal errors on stderr: drain it concurrently and keep
	// the last ERROR line so the failure can be surfaced to the client.
	stderrDone := make(chan string, 1)
	go func() {
		stderrDone <- consumeYtDlpErrors(stderr, g.Id, g.URL)
	}()

	g.SetPending(false)

	g.SetProgress(internal.DownloadProgress{Status: internal.StatusDownloading})

	// Drain both pipes before Wait: StdoutPipe/StderrPipe must be fully read
	// before Wait is called, otherwise the final postprocess line can be lost.
	<-logsDone
	errLine := <-stderrDone
	waitErr := cmd.Wait()

	stdout.Close()
	g.Complete()
	cancel()

	if waitErr != nil || errLine != "" {
		g.fail(errLine, waitErr)

		if waitErr != nil {
			return waitErr
		}

		return errors.New(errLine)
	}

	g.finalizeSuccess()

	return nil
}

// finalizeSuccess records the real file size from disk (yt-dlp often reports
// no filesize_approx for HLS streams), falls back to the filename as the title
// and clears the stale transfer speed so the footer stops counting it.
func (g *GenericDownloader) finalizeSuccess() {
	saved := g.outputSnapshot().SavedFilePath
	patch := common.DownloadMetadata{}

	if saved != "" {
		if fi, err := os.Stat(saved); err == nil && fi.Size() > 0 {
			patch.Size = fi.Size()
		}
		if g.snapshotMetadata().Title == "" {
			base := filepath.Base(saved)
			patch.Title = strings.TrimSuffix(base, filepath.Ext(base))
		}
	}

	if patch.Size > 0 || patch.Title != "" {
		g.MergeMetadata(patch)
	}

	g.progressMu.Lock()
	g.progress.Status = internal.StatusCompleted
	g.progress.Error = ""
	g.progress.Speed = 0
	g.progress.ETA = 0
	g.progressMu.Unlock()

	g.notifyChange()
}

// fail marks the download as errored, keeping the yt-dlp error message in the
// snapshot so the UI can show it.
func (g *GenericDownloader) fail(errLine string, waitErr error) {
	msg := errLine
	if msg == "" && waitErr != nil {
		msg = waitErr.Error()
	}
	if msg == "" {
		msg = "unknown error"
	}

	g.progressMu.Lock()
	g.progress.Status = internal.StatusErrored
	g.progress.Speed = 0
	g.progress.ETA = 0
	g.progress.Error = msg
	g.progressMu.Unlock()

	g.notifyChange()

	slog.Error("download failed",
		slog.String("id", g.Id),
		slog.String("url", g.URL),
		slog.String("err", msg),
	)
}

func (g *GenericDownloader) Stop() error {
	defer func() {
		g.progressMu.Lock()
		g.progress.Status = internal.StatusCompleted
		g.progress.Speed = 0
		g.progress.ETA = 0
		g.progressMu.Unlock()
		g.Complete()
		g.notifyChange()
	}()
	// yt-dlp uses multiple child process the parent process
	// has been spawned with setPgid = true. To properly kill
	// all subprocesses a SIGTERM need to be sent to the correct
	// process group
	if g.proc == nil {
		return errors.New("*os.Process not set")
	}

	pgid, err := syscall.Getpgid(g.proc.Pid)
	if err != nil {
		return err
	}
	if err := syscall.Kill(-pgid, syscall.SIGTERM); err != nil {
		return err
	}

	return nil
}

func (g *GenericDownloader) Status() internal.ProcessSnapshot {
	g.progressMu.Lock()
	progress := g.progress
	g.progressMu.Unlock()

	return internal.ProcessSnapshot{
		Id:             g.Id,
		Info:           g.snapshotMetadata(),
		Progress:       progress,
		Output:         g.outputSnapshot(),
		Params:         g.params(),
		Completed:      g.isCompleted(),
		DownloaderName: "generic",
	}
}

func (g *GenericDownloader) params() []string {
	g.stateMu.Lock()
	defer g.stateMu.Unlock()

	return slices.Clone(g.Params)
}

func (g *GenericDownloader) outputSnapshot() internal.DownloadOutput {
	g.stateMu.Lock()
	defer g.stateMu.Unlock()

	return g.output
}

func (g *GenericDownloader) setState(o internal.DownloadOutput, params []string) {
	g.stateMu.Lock()
	g.output = o
	g.Params = params
	g.stateMu.Unlock()

	g.notifyChange()
}

func (g *GenericDownloader) UpdateSavedFilePath(p string) {
	g.stateMu.Lock()
	g.output.SavedFilePath = p
	g.stateMu.Unlock()

	g.notifyChange()
}

func (g *GenericDownloader) SetOutput(o internal.DownloadOutput) {
	g.stateMu.Lock()
	g.output = o
	g.stateMu.Unlock()

	g.notifyChange()
}

func (g *GenericDownloader) SetProgress(p internal.DownloadProgress) {
	g.progressMu.Lock()

	// keep a previously reported error and status, progress updates must not
	// downgrade an errored download
	if g.progress.Error != "" && p.Status != internal.StatusErrored {
		p.Error = g.progress.Error
		p.Status = internal.StatusErrored
	}

	g.progress = p
	g.progressMu.Unlock()

	g.notifyChange()
}

func (g *GenericDownloader) SetMetadata(fetcher func(url string) (*common.DownloadMetadata, error)) {
	g.FetchMetadata(fetcher)
}

func (g *GenericDownloader) GetId() string  { return g.Id }
func (g *GenericDownloader) GetUrl() string { return g.URL }

func (g *GenericDownloader) RestoreFromSnapshot(snap *internal.ProcessSnapshot) error {
	if snap == nil {
		return errors.New("cannot restore nil snapshot")
	}

	s := *snap

	g.Id = s.Id
	g.Metadata = s.Info

	if g.Metadata.URL == "" {
		g.Metadata.URL = g.Metadata.OriginalURL
	}
	if g.Metadata.OriginalURL == "" {
		g.Metadata.OriginalURL = g.Metadata.URL
	}
	g.URL = g.Metadata.URL

	// Repair snapshots written before metadata extraction was made reliable:
	// recover the title from the saved filename and read the real file size
	// for completed downloads instead of showing "未知标题" and "0 B".
	if s.Completed || s.Progress.Status == internal.StatusCompleted {
		if s.Output.SavedFilePath != "" {
			if g.Metadata.Title == "" {
				base := filepath.Base(s.Output.SavedFilePath)
				g.Metadata.Title = strings.TrimSuffix(base, filepath.Ext(base))
			}
			if fi, err := os.Stat(s.Output.SavedFilePath); err == nil && fi.Size() > 0 {
				g.Metadata.Size = fi.Size()
			}
		}
	}

	params := s.Params
	if legacyExecArgs(params) {
		// snapshots written by older versions hold the full yt-dlp command
		// line: keep the user's flags, the server rebuilds the rest
		params = stripServerArgs(params)
	}

	g.stateMu.Lock()
	g.output = s.Output
	g.Params = params
	g.stateMu.Unlock()

	g.mutex.Lock()
	g.Completed = s.Completed
	g.mutex.Unlock()

	g.progressMu.Lock()
	g.progress = s.Progress
	// Clear speeds left behind by older snapshots; otherwise completed jobs
	// keep inflating the total download speed forever.
	if g.progress.Status == internal.StatusCompleted || g.progress.Status == internal.StatusErrored {
		g.progress.Speed = 0
		g.progress.ETA = 0
	}
	g.progressMu.Unlock()

	return nil
}

// ResetForRetry clears the terminal error state so the same job can be
// queued again after a failed attempt. The id, URL, metadata and output
// template are kept; only the stale progress and saved path are discarded.
func (g *GenericDownloader) ResetForRetry() error {
	if g.URL == "" {
		return errors.New("download URL is missing")
	}

	g.progressMu.Lock()
	g.progress = internal.DownloadProgress{Status: internal.StatusPending}
	g.progressMu.Unlock()

	g.mutex.Lock()
	g.Completed = false
	g.Pending = false
	g.mutex.Unlock()

	g.stateMu.Lock()
	g.output.SavedFilePath = ""
	g.stateMu.Unlock()

	g.notifyChange()
	return nil
}

func (g *GenericDownloader) IsCompleted() bool { return g.isCompleted() }
