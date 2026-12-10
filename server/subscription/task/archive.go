package task

import (
	"bufio"
	"bytes"
	"context"
	"errors"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/urie96/yt-dlp-web-ui/config"
)

// downloadExists performs a search on the archive.txt file and determines if a
// download has already been done.
func downloadExists(ctx context.Context, url string) (bool, error) {
	cmd := exec.CommandContext(
		ctx,
		config.Instance().Paths.DownloaderPath,
		"--print",
		"%(extractor)s %(id)s",
		url,
	)
	stdout, err := cmd.Output()
	if err != nil {
		return false, err
	}

	extractorAndURL := bytes.Trim(stdout, "\n")

	fd, err := os.Open(filepath.Join(config.Instance().Dir(), "archive.txt"))
	if err != nil {
		// no archive yet: nothing has been downloaded for this subscription
		if errors.Is(err, fs.ErrNotExist) {
			return false, nil
		}

		return false, err
	}
	defer fd.Close()

	scanner := bufio.NewScanner(fd)

	// linear scan to keep memory usage low; a pre-sorted, hashed version of
	// archive.txt could be loaded in memory and binary-searched instead.
	for scanner.Scan() {
		if bytes.Equal(scanner.Bytes(), extractorAndURL) {
			return true, nil
		}
	}

	if err := scanner.Err(); err != nil {
		return false, err
	}

	return false, nil
}
