package internal

import (
	"github.com/urie96/yt-dlp-web-ui/common"
)

// Used to unmarshall yt-dlp progress/postprocess output. The metadata fields
// are emitted alongside the progress data so that the running download itself
// becomes the source of truth for title/thumbnail/size.
type ProgressTemplate struct {
	Percentage string  `json:"percentage"`
	Speed      float64 `json:"speed"`
	Eta        float64 `json:"eta"`

	TotalBytes         float64 `json:"total_bytes"`
	TotalBytesEstimate float64 `json:"total_bytes_estimate"`
	DownloadedBytes    float64 `json:"downloaded_bytes"`

	FilePath string `json:"filepath"`

	Title          string  `json:"title"`
	Thumbnail      string  `json:"thumbnail"`
	FilesizeApprox float64 `json:"filesize_approx"`
	Filesize       float64 `json:"filesize"`
	Resolution     string  `json:"resolution"`
	VCodec         string  `json:"vcodec"`
	ACodec         string  `json:"acodec"`
	Extension      string  `json:"ext"`
	OriginalURL    string  `json:"original_url"`
}

type PostprocessTemplate struct {
	FilePath string `json:"filepath"`
}

// Defines where and how the download needs to be saved
type DownloadOutput struct {
	Path          string
	Filename      string
	SavedFilePath string `json:"savedFilePath"`
}

// Progress for the Running call
type DownloadProgress struct {
	Status     int     `json:"process_status"`
	Percentage string  `json:"percentage"`
	Speed      float64 `json:"speed"`
	ETA        float64 `json:"eta"`
	// Error holds yt-dlp's message when the process failed.
	Error string `json:"error,omitempty"`
}

// struct representing the response sent to the client
// as JSON-RPC result field
type ProcessSnapshot struct {
	Id             string                  `json:"id"`
	Progress       DownloadProgress        `json:"progress"`
	Info           common.DownloadMetadata `json:"info"`
	Output         DownloadOutput          `json:"output"`
	Params         []string                `json:"params"`
	Completed      bool                    `json:"completed"`
	DownloaderName string                  `json:"downloader_name"`
}

// struct representing the current status of the memoryDB
// used for serializaton/persistence reasons
type Session struct {
	Snapshots []ProcessSnapshot `json:"processes"`
}

// struct representing the intent to stop a specific process
type AbortRequest struct {
	Id string `json:"id"`
}

// struct representing the intent to start a download
type DownloadRequest struct {
	Id     string
	URL    string   `json:"url"`
	Path   string   `json:"path"`
	Rename string   `json:"rename"`
	Params []string `json:"params"`
}

// struct representing request of creating a netscape cookies file
type SetCookiesRequest struct {
	Cookies string `json:"cookies"`
}

// represents a user defined collection of yt-dlp arguments
type CustomTemplate struct {
	Id      string `json:"id"`
	Name    string `json:"name"`
	Content string `json:"content"`
}

const (
	StatusPending = iota
	StatusDownloading
	StatusCompleted
	StatusErrored
)
