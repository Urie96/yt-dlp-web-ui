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

func (d *DownloaderBase) FetchMetadata(fetcher func(url string) (*common.DownloadMetadata, error)) {
	// the fetcher spawns a yt-dlp process: never hold the lock while waiting
	meta, err := fetcher(d.URL)
	if err != nil {
		slog.Error("failed to retrieve metadata", slog.String("err", err.Error()))
		return
	}

	d.mutex.Lock()
	d.Metadata = *meta
	d.mutex.Unlock()

	d.notifyChange()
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
