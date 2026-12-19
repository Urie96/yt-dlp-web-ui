// Package thumbnails implements the image caching and frame extraction shared
// by the downloads and filebrowser thumbnail endpoints.
package thumbnails

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const maxRemoteBytes = 8 << 20

// Serve writes a cached thumbnail file if it exists and is non-empty. It
// returns false when there is nothing to serve.
func Serve(w http.ResponseWriter, r *http.Request, path string) bool {
	f, err := os.Open(path)
	if err != nil {
		return false
	}
	defer f.Close()

	fi, err := f.Stat()
	if err != nil || fi.IsDir() || fi.Size() == 0 {
		return false
	}

	if ct := mime.TypeByExtension(filepath.Ext(path)); ct != "" {
		w.Header().Set("Content-Type", ct)
	}
	w.Header().Set("Cache-Control", "private, max-age=86400")
	http.ServeContent(w, r, path, fi.ModTime(), f)
	return true
}

// FetchRemoteImage downloads an image URL, validating that it is actually an
// image and not an error page.
func FetchRemoteImage(ctx context.Context, url string) ([]byte, error) {
	if !strings.HasPrefix(url, "http://") && !strings.HasPrefix(url, "https://") {
		return nil, errors.New("unsupported thumbnail url")
	}

	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, errors.New("thumbnail server returned " + resp.Status)
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxRemoteBytes+1))
	if err != nil {
		return nil, err
	}
	if len(data) == 0 || len(data) > maxRemoteBytes {
		return nil, errors.New("invalid thumbnail size")
	}

	if ct := resp.Header.Get("Content-Type"); ct != "" {
		if mt, _, err := mime.ParseMediaType(ct); err == nil && !strings.HasPrefix(mt, "image/") {
			return nil, errors.New("thumbnail is not an image: " + ct)
		}
	} else if !strings.HasPrefix(http.DetectContentType(data), "image/") {
		return nil, errors.New("thumbnail is not an image")
	}

	return data, nil
}

func WriteAtomic(path string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return err
	}

	tmp, err := os.CreateTemp(filepath.Dir(path), filepath.Base(path)+".tmp-*")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpName)
		return err
	}
	return os.Rename(tmpName, path)
}

// ExtractVideoFrame uses ffmpeg to create a 640px-wide JPEG cover from the
// video. It seeks a little way into the video (10%, clamped to 3s..30s)
// instead of using the opening frame, which is very often a black screen or
// an intro/logo shared by many videos.
func ExtractVideoFrame(ctx context.Context, videoPath, dest string) error {
	ffmpeg, err := exec.LookPath("ffmpeg")
	if err != nil {
		return err
	}

	if err := os.MkdirAll(filepath.Dir(dest), 0755); err != nil {
		return err
	}

	tmp := dest + ".frame.jpg"
	os.Remove(tmp)

	for _, seek := range frameSeekCandidates(ctx, videoPath) {
		cctx, cancel := context.WithTimeout(ctx, 25*time.Second)
		cmd := exec.CommandContext(cctx, ffmpeg,
			"-y", "-loglevel", "error",
			"-ss", seek,
			"-i", videoPath,
			"-frames:v", "1",
			"-vf", "scale=640:-2",
			"-q:v", "4",
			tmp,
		)
		out := &bytes.Buffer{}
		cmd.Stdout = out
		cmd.Stderr = out
		err = cmd.Run()
		cancel()

		if err == nil {
			if fi, statErr := os.Stat(tmp); statErr == nil && fi.Size() > 0 {
				return os.Rename(tmp, dest)
			}
		}
		os.Remove(tmp)
	}

	return errors.New("ffmpeg failed to extract a frame")
}

func frameSeekCandidates(ctx context.Context, videoPath string) []string {
	duration := probeDuration(ctx, videoPath)
	if duration <= 0 {
		return []string{"00:00:10", "00:00:03", "00:00:00"}
	}

	target := duration * 0.1
	if target < 3 {
		target = duration * 0.25
	}
	if target > 30 {
		target = 30
	}
	if target > duration-0.5 {
		target = duration * 0.5
	}

	candidates := []string{fmt.Sprintf("%.3f", target)}
	for _, fallback := range []string{"00:00:30", "00:00:10", "00:00:03", "00:00:00"} {
		secs := seekSeconds(fallback)
		if secs < duration-0.1 {
			candidates = append(candidates, fallback)
		}
	}
	return candidates
}

func seekSeconds(s string) float64 {
	parts := strings.Split(s, ":")
	if len(parts) != 3 {
		return 0
	}
	h, _ := strconv.ParseFloat(parts[0], 64)
	m, _ := strconv.ParseFloat(parts[1], 64)
	sec, _ := strconv.ParseFloat(parts[2], 64)
	return h*3600 + m*60 + sec
}

func probeDuration(ctx context.Context, videoPath string) float64 {
	ffprobe, err := exec.LookPath("ffprobe")
	if err != nil {
		return 0
	}

	cctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	out, err := exec.CommandContext(cctx, ffprobe,
		"-v", "error",
		"-show_entries", "format=duration",
		"-of", "default=nw=1:nk=1",
		videoPath,
	).Output()
	if err != nil {
		return 0
	}

	d, err := strconv.ParseFloat(strings.TrimSpace(string(out)), 64)
	if err != nil || d <= 0 {
		return 0
	}
	return d
}
