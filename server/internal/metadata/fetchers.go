package metadata

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"os/exec"
	"syscall"
	"time"

	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/config"
)

func DefaultFetcher(url string) (*common.DownloadMetadata, error) {
	args := append([]string{url, "-J"}, config.Instance().CookiesArgs()...)
	cmd := exec.Command(config.Instance().Paths.DownloaderPath, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}

	stderr, err := cmd.StderrPipe()
	if err != nil {
		return nil, err
	}

	meta := common.DownloadMetadata{
		URL:       url,
		CreatedAt: time.Now(),
	}

	if err := cmd.Start(); err != nil {
		return nil, err
	}

	var bufferedStderr bytes.Buffer

	go func() {
		io.Copy(&bufferedStderr, stderr)
	}()

	slog.Info("retrieving metadata", slog.String("url", url))

	if err := json.NewDecoder(stdout).Decode(&meta); err != nil {
		return nil, err
	}

	if err := cmd.Wait(); err != nil {
		return nil, errors.New(bufferedStderr.String())
	}

	return &meta, nil
}
