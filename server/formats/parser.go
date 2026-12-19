package formats

import (
	"encoding/json"
	"log/slog"
	"os/exec"

	"github.com/urie96/yt-dlp-web-ui/config"
)

func ParseURL(url string) (*Metadata, error) {
	args := append([]string{url, "-J"}, config.Instance().CookiesArgs()...)
	cmd := exec.Command(config.Instance().Paths.DownloaderPath, args...)

	stdout, err := cmd.Output()
	if err != nil {
		slog.Error("failed to retrieve metadata", slog.String("err", err.Error()))
		return nil, err
	}

	slog.Info(
		"retrieving metadata",
		slog.String("caller", "getFormats"),
		slog.String("url", url),
	)

	info := &Metadata{URL: url}

	if err := json.Unmarshal(stdout, info); err != nil {
		return nil, err
	}

	// yt-dlp's "url" field is the CDN media URL, preserve the page URL that
	// was passed in instead.
	info.URL = url

	return info, nil
}
