package downloaders

import (
	"log/slog"
	"sync"

	"github.com/urie96/yt-dlp-web-ui/common"
)

type DownloaderBase struct {
	Id        string
	URL       string
	Metadata  common.DownloadMetadata
	Pending   bool
	Completed bool

	mutex    sync.Mutex
	onChange func()
}

// SetOnChange registers the callback fired whenever the download state
// changes.
func (d *DownloaderBase) SetOnChange(fn func()) {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	d.onChange = fn
}

// notifyChange tells the observer (usually the kv.Store) that this download
// changed. Implementations must keep it cheap and non-blocking.
func (d *DownloaderBase) notifyChange() {
	d.mutex.Lock()
	fn := d.onChange
	d.mutex.Unlock()

	if fn != nil {
		fn()
	}
}

// isCompleted reports whether the download reached a terminal state.
func (d *DownloaderBase) isCompleted() bool {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	return d.Completed
}

// snapshotMetadata returns a copy of the metadata, safe to read concurrently.
func (d *DownloaderBase) snapshotMetadata() common.DownloadMetadata {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	return d.Metadata
}

// MergeMetadata fills in the fields reported by yt-dlp without erasing values
// that are already known (for example the user supplied page URL or a title
// obtained from an earlier run). It reports whether anything changed.
func (d *DownloaderBase) MergeMetadata(meta common.DownloadMetadata) bool {
	d.mutex.Lock()
	changed := false

	if meta.URL != "" && d.Metadata.URL == "" {
		d.Metadata.URL = meta.URL
		changed = true
	}
	if meta.OriginalURL != "" && d.Metadata.OriginalURL != meta.OriginalURL {
		d.Metadata.OriginalURL = meta.OriginalURL
		changed = true
	}
	if meta.Title != "" && d.Metadata.Title != meta.Title {
		d.Metadata.Title = meta.Title
		changed = true
	}
	if meta.Thumbnail != "" && d.Metadata.Thumbnail != meta.Thumbnail {
		d.Metadata.Thumbnail = meta.Thumbnail
		changed = true
	}
	if meta.Resolution != "" && d.Metadata.Resolution != meta.Resolution {
		d.Metadata.Resolution = meta.Resolution
		changed = true
	}
	if meta.Size > 0 && d.Metadata.Size != meta.Size {
		d.Metadata.Size = meta.Size
		changed = true
	}
	if meta.VCodec != "" && d.Metadata.VCodec != meta.VCodec {
		d.Metadata.VCodec = meta.VCodec
		changed = true
	}
	if meta.ACodec != "" && d.Metadata.ACodec != meta.ACodec {
		d.Metadata.ACodec = meta.ACodec
		changed = true
	}
	if meta.Extension != "" && d.Metadata.Extension != meta.Extension {
		d.Metadata.Extension = meta.Extension
		changed = true
	}
	if meta.FileName != "" && d.Metadata.FileName != meta.FileName {
		d.Metadata.FileName = meta.FileName
		changed = true
	}
	if !meta.CreatedAt.IsZero() && d.Metadata.CreatedAt.IsZero() {
		d.Metadata.CreatedAt = meta.CreatedAt
		changed = true
	}

	d.mutex.Unlock()

	if changed {
		d.notifyChange()
	}

	return changed
}

func (d *DownloaderBase) FetchMetadata(fetcher func(url string) (*common.DownloadMetadata, error)) {
	// the fetcher spawns a yt-dlp process: never hold the lock while waiting
	meta, err := fetcher(d.URL)
	if err != nil {
		slog.Error("failed to retrieve metadata", slog.String("err", err.Error()))
		return
	}

	d.MergeMetadata(*meta)
}

func (d *DownloaderBase) SetPending(p bool) {
	d.mutex.Lock()
	d.Pending = p
	d.mutex.Unlock()

	d.notifyChange()
}

func (d *DownloaderBase) Complete() {
	d.mutex.Lock()
	d.Completed = true
	d.mutex.Unlock()

	d.notifyChange()
}
