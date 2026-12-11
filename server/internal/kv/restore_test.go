package kv

import (
	"testing"

	"github.com/urie96/yt-dlp-web-ui/internal"
	"github.com/urie96/yt-dlp-web-ui/internal/downloaders"
)

func restoredWithStatus(status int) downloaders.Downloader {
	d := downloaders.NewGenericDownload("", nil)
	_ = d.RestoreFromSnapshot(&internal.ProcessSnapshot{
		Id:       "abc",
		Progress: internal.DownloadProgress{Status: status},
	})

	return d
}

// a restart must not replay finished jobs nor errors the user already saw
func TestIsInFlight(t *testing.T) {
	cases := []struct {
		status int
		want   bool
	}{
		{internal.StatusPending, true},
		{internal.StatusDownloading, true},
		{internal.StatusCompleted, false},
		{internal.StatusErrored, false},
	}

	for _, c := range cases {
		if got := isInFlight(restoredWithStatus(c.status)); got != c.want {
			t.Fatalf("status %d: got %v want %v", c.status, got, c.want)
		}
	}
}
