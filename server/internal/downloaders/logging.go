package downloaders

import (
	"encoding/json"
	"log/slog"
	"strconv"
	"strings"

	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/internal"
)

type LogConsumer interface {
	GetName() string
	ParseLogEntry(entry []byte, downloader Downloader)
}

type JSONLogConsumer struct{}

func NewJSONLogConsumer() LogConsumer {
	return &JSONLogConsumer{}
}

func (j *JSONLogConsumer) GetName() string { return "json-log-consumer" }

func parsePercentage(raw string) float64 {
	raw = strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(raw), "%"))
	v, err := strconv.ParseFloat(raw, 64)
	if err != nil {
		return 0
	}
	return v
}

func (j *JSONLogConsumer) ParseLogEntry(entry []byte, d Downloader) {
	var line internal.ProgressTemplate

	if err := json.Unmarshal(entry, &line); err != nil {
		return
	}

	if line.Percentage != "" {
		d.SetProgress(internal.DownloadProgress{
			Status:     internal.StatusDownloading,
			Percentage: line.Percentage,
			Speed:      line.Speed,
			ETA:        line.Eta,
		})

		slog.Info("progress",
			slog.String("id", j.GetShortId(d.GetId())),
			slog.String("url", d.GetUrl()),
			slog.String("percentage", line.Percentage),
		)
	}

	// yt-dlp includes the video metadata in every progress/postprocess
	// template expansion, so a successful download always has a title,
	// thumbnail and size even if a separate metadata probe would have failed.
	patch := common.DownloadMetadata{
		Title:       line.Title,
		Thumbnail:   line.Thumbnail,
		Resolution:  line.Resolution,
		VCodec:      line.VCodec,
		ACodec:      line.ACodec,
		Extension:   line.Extension,
		OriginalURL: line.OriginalURL,
		FileName:    line.FilePath,
	}

	switch {
	case line.TotalBytes > 0:
		patch.Size = int64(line.TotalBytes)
	case line.TotalBytesEstimate > 0:
		patch.Size = int64(line.TotalBytesEstimate)
	case line.FilesizeApprox > 0:
		patch.Size = int64(line.FilesizeApprox)
	case line.Filesize > 0:
		patch.Size = int64(line.Filesize)
	case line.DownloadedBytes > 0:
		// HLS downloads often report no total size; derive one from the live
		// percentage so the UI does not show 0 B while downloading.
		if pct := parsePercentage(line.Percentage); pct > 0 && pct < 100 {
			patch.Size = int64(line.DownloadedBytes * 100 / pct)
		}
	}

	if patch.Title != "" || patch.Thumbnail != "" || patch.Size > 0 ||
		patch.Resolution != "" || patch.OriginalURL != "" || patch.FileName != "" ||
		patch.VCodec != "" || patch.ACodec != "" || patch.Extension != "" {
		d.MergeMetadata(patch)
	}

	if line.FilePath != "" {
		d.UpdateSavedFilePath(line.FilePath)
	}
}

func (j *JSONLogConsumer) GetShortId(id string) string {
	return strings.Split(id, "-")[0]
}

//TODO: split in different files

type FFMpegLogConsumer struct{}

func NewFFMpegLogConsumer() LogConsumer {
	return &JSONLogConsumer{}
}

func (f *FFMpegLogConsumer) GetName() string { return "ffmpeg-log-consumer" }

func (f *FFMpegLogConsumer) ParseLogEntry(entry []byte, d Downloader) {
	slog.Info("ffmpeg output",
		slog.String("id", d.GetId()),
		slog.String("url", d.GetUrl()),
		slog.String("output", string(entry)),
	)
}
