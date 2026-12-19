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

type sizeInfo struct {
	FilesizeApprox float64 `json:"filesize_approx"`
	Filesize       float64 `json:"filesize"`
}

func sizeOf(f sizeInfo) int64 {
	if f.FilesizeApprox > 0 {
		return int64(f.FilesizeApprox)
	}
	return int64(f.Filesize)
}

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

	type rawInfo struct {
		common.DownloadMetadata
		Formats          []sizeInfo `json:"formats"`
		RequestedFormats []sizeInfo `json:"requested_formats"`
	}

	raw := rawInfo{
		DownloadMetadata: common.DownloadMetadata{
			URL:       url,
			CreatedAt: time.Now(),
		},
	}

	if err := cmd.Start(); err != nil {
		return nil, err
	}

	var bufferedStderr bytes.Buffer

	go func() {
		io.Copy(&bufferedStderr, stderr)
	}()

	slog.Info("retrieving metadata", slog.String("url", url))

	if err := json.NewDecoder(stdout).Decode(&raw); err != nil {
		return nil, err
	}

	if err := cmd.Wait(); err != nil {
		return nil, errors.New(bufferedStderr.String())
	}

	meta := raw.DownloadMetadata
	// yt-dlp's top-level "url" points at the CDN media, not the page the user
	// pasted. Keep the page URL so the UI copies the real source link.
	meta.URL = url
	if meta.OriginalURL == "" {
		meta.OriginalURL = url
	}
	if meta.Size <= 0 {
		var total int64
		for _, f := range raw.RequestedFormats {
			total += sizeOf(f)
		}
		if total > 0 {
			meta.Size = total
		} else {
			for _, f := range raw.Formats {
				if s := sizeOf(f); s > meta.Size {
					meta.Size = s
				}
			}
		}
	}

	return &meta, nil
}
