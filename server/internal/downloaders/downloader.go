package downloaders

import (
	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/internal"
)

type Downloader interface {
	Start() error
	Stop() error
	Status() internal.ProcessSnapshot

	SetOutput(output internal.DownloadOutput)
	SetProgress(progress internal.DownloadProgress)
	SetMetadata(fetcher func(url string) (*common.DownloadMetadata, error))
	MergeMetadata(meta common.DownloadMetadata) bool
	SetPending(p bool)

	// SetOnChange registers a callback invoked on every state change so that
	// the storage layer can push updates to connected clients.
	SetOnChange(fn func())

	IsCompleted() bool
	Complete()
	ResetForRetry() error

	UpdateSavedFilePath(path string)

	RestoreFromSnapshot(*internal.ProcessSnapshot) error

	GetId() string
	GetUrl() string
}
