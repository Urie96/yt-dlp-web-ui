package downloaders

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/internal"
)

func TestLogConsumerMergesMetadata(t *testing.T) {
	d := NewGenericDownload("https://example.com/watch?v=1", nil)
	d.SetOnChange(func() {})

	entry := []byte(`{"percentage":" 50.0%","speed":1024,"eta":10,"total_bytes":2048,"title":"Example title","thumbnail":"https://cdn.example.com/thumb.jpg","resolution":"1920x1080","vcodec":"avc1","acodec":"mp4a","ext":"mp4","original_url":"https://example.com/watch?v=1","filepath":"/downloads/Example title.mp4"}`)
	NewJSONLogConsumer().ParseLogEntry(entry, d)

	snap := d.Status()
	if snap.Info.Title != "Example title" {
		t.Fatalf("title not merged: %q", snap.Info.Title)
	}
	if snap.Info.URL != "https://example.com/watch?v=1" {
		t.Fatalf("page url must not be replaced by yt-dlp media url: %q", snap.Info.URL)
	}
	if snap.Info.Thumbnail != "https://cdn.example.com/thumb.jpg" {
		t.Fatalf("thumbnail not merged: %q", snap.Info.Thumbnail)
	}
	if snap.Info.Size != 2048 {
		t.Fatalf("size not merged: %d", snap.Info.Size)
	}
	if snap.Output.SavedFilePath != "/downloads/Example title.mp4" {
		t.Fatalf("saved path not updated: %q", snap.Output.SavedFilePath)
	}
	if snap.Progress.Percentage != " 50.0%" {
		t.Fatalf("progress not updated: %q", snap.Progress.Percentage)
	}
}

func TestRestoreBackfillsCompletedMetadata(t *testing.T) {
	dir := t.TempDir()
	video := filepath.Join(dir, "Recovered title.mp4")
	if err := os.WriteFile(video, make([]byte, 4096), 0644); err != nil {
		t.Fatal(err)
	}

	d := NewGenericDownload("", nil)
	err := d.RestoreFromSnapshot(&internal.ProcessSnapshot{
		Id:        "abc",
		Progress:  internal.DownloadProgress{Status: internal.StatusCompleted},
		Completed: true,
		Output:    internal.DownloadOutput{SavedFilePath: video},
	})
	if err != nil {
		t.Fatalf("restore failed: %v", err)
	}

	snap := d.Status()
	if snap.Info.Title != "Recovered title" {
		t.Fatalf("expected title from filename, got %q", snap.Info.Title)
	}
	if snap.Info.Size != 4096 {
		t.Fatalf("expected size from file, got %d", snap.Info.Size)
	}
}

func TestSeedMetadataKeepsOriginalURL(t *testing.T) {
	d := NewGenericDownload("https://example.com/v", nil)
	snap := d.Status()
	if snap.Info.URL != "https://example.com/v" || snap.Info.OriginalURL != "https://example.com/v" {
		t.Fatalf("url not seeded: %+v", snap.Info)
	}
	if snap.Info.CreatedAt.IsZero() {
		t.Fatal("created_at should be seeded")
	}

	d.MergeMetadata(common.DownloadMetadata{Title: "Title"})
	if snap := d.Status(); snap.Info.URL != "https://example.com/v" {
		t.Fatalf("merge overwrote page url: %q", snap.Info.URL)
	}
}
