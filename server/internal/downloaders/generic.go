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

	"github.com/google/uuid"
	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/config"
	"github.com/urie96/yt-dlp-web-ui/internal"
)

const downloadTemplate = `download:
{
	"eta":%(progress.eta)s,
	"percentage":"%(progress._percent_str)s",
	"speed":%(progress.speed)s
}`

// filename not returning the correct extension after postprocess
const postprocessTemplate = `postprocess:
{
	"filepath":"%(info.filepath)s"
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

	logs := make(chan []byte, 2)
	go produceLogs(stdout, logs)
	go consumeLogs(ctx, logs, g.logConsumer, g)

	// yt-dlp reports fatal errors on stderr: drain it concurrently and keep
	// the last ERROR line so the failure can be surfaced to the client.
	stderrDone := make(chan string, 1)
	go func() {
		stderrDone <- consumeYtDlpErrors(stderr, g.Id, g.URL)
	}()

	g.SetPending(false)

	g.SetProgress(internal.DownloadProgress{Status: internal.StatusDownloading})

	waitErr := cmd.Wait()

	stdout.Close()
	g.Complete()
	cancel()

	errLine := <-stderrDone
	if waitErr != nil || errLine != "" {
		g.fail(errLine, waitErr)

		if waitErr != nil {
			return waitErr
		}

		return errors.New(errLine)
	}

	g.progressMu.Lock()
	g.progress.Status = internal.StatusCompleted
	g.progress.Error = ""
	g.progressMu.Unlock()

	g.notifyChange()

	return nil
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
	g.URL = s.Info.URL
	g.Metadata = s.Info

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
	g.progressMu.Unlock()

	return nil
}

func (g *GenericDownloader) IsCompleted() bool { return g.isCompleted() }
