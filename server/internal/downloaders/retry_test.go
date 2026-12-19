package downloaders

import (
	"testing"

	"github.com/urie96/yt-dlp-web-ui/internal"
)

func TestResetForRetryClearsFailure(t *testing.T) {
	d := NewGenericDownload("https://example.com/v", []string{"-f", "best"})
	_ = d.RestoreFromSnapshot(&internal.ProcessSnapshot{
		Id:        "abc",
		Info:      d.Status().Info,
		Progress:  internal.DownloadProgress{Status: internal.StatusErrored, Error: "network failed"},
		Output:    internal.DownloadOutput{Path: "/downloads", Filename: "%(title)s.%(ext)s", SavedFilePath: "/downloads/old.mp4"},
		Params:    []string{"-f", "best"},
		Completed: true,
	})

	if err := d.ResetForRetry(); err != nil {
		t.Fatalf("reset failed: %v", err)
	}

	snap := d.Status()
	if snap.Progress.Status != internal.StatusPending {
		t.Fatalf("expected pending, got %d", snap.Progress.Status)
	}
	if snap.Progress.Error != "" {
		t.Fatalf("error was not cleared: %q", snap.Progress.Error)
	}
	if snap.Completed {
		t.Fatal("completed flag was not cleared")
	}
	if snap.Info.URL != "https://example.com/v" {
		t.Fatalf("url lost: %q", snap.Info.URL)
	}
	if snap.Output.SavedFilePath != "" || snap.Output.Path != "/downloads" {
		t.Fatalf("unexpected output state: %+v", snap.Output)
	}

	// A new progress line must not get stuck behind the previous error.
	d.SetProgress(internal.DownloadProgress{Status: internal.StatusDownloading, Percentage: " 10.0%"})
	if got := d.Status().Progress; got.Status != internal.StatusDownloading || got.Error != "" {
		t.Fatalf("progress stuck after retry: %+v", got)
	}
}
