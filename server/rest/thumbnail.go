package rest

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"path/filepath"
	"strings"
	"sync"

	"github.com/go-chi/chi/v5"
	"github.com/urie96/yt-dlp-web-ui/config"
	"github.com/urie96/yt-dlp-web-ui/internal"
	"github.com/urie96/yt-dlp-web-ui/internal/thumbnails"
)

var thumbnailMu sync.Mutex

func thumbnailPath(id string) string {
	return filepath.Join(config.Instance().Paths.LocalDatabasePath, "thumbnails", id)
}

// Thumbnail serves a locally cached copy of the download's thumbnail. Remote
// CDN thumbnail URLs are signed and expire (and some extractors omit them), so
// the server caches the image while it is valid and falls back to extracting a
// frame from the downloaded video with ffmpeg.
func (h *Handler) Thumbnail() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id := chi.URLParam(r, "id")
		if id == "" || strings.ContainsAny(id, `/\`) || id == "." || id == ".." {
			http.Error(w, "invalid id", http.StatusBadRequest)
			return
		}

		dl, err := h.service.mdb.Get(id)
		if err != nil {
			http.NotFound(w, r)
			return
		}

		snap := dl.Status()
		path := thumbnailPath(id)

		if thumbnails.Serve(w, r, path) {
			return
		}

		thumbnailMu.Lock()
		if !thumbnails.Serve(w, r, path) {
			if err := ensureThumbnail(r.Context(), path, snap); err != nil {
				slog.Debug("thumbnail unavailable",
					slog.String("id", id),
					slog.String("err", err.Error()),
				)
				http.NotFound(w, r)
				thumbnailMu.Unlock()
				return
			}
			thumbnails.Serve(w, r, path)
		}
		thumbnailMu.Unlock()
	}
}

func ensureThumbnail(ctx context.Context, path string, snap internal.ProcessSnapshot) error {
	if snap.Info.Thumbnail != "" {
		if data, err := thumbnails.FetchRemoteImage(ctx, snap.Info.Thumbnail); err == nil {
			return thumbnails.WriteAtomic(path, data)
		} else {
			slog.Debug("failed to cache remote thumbnail",
				slog.String("id", snap.Id),
				slog.String("err", err.Error()),
			)
		}
	}

	if snap.Output.SavedFilePath != "" && snap.Completed {
		if err := thumbnails.ExtractVideoFrame(ctx, snap.Output.SavedFilePath, path); err == nil {
			return nil
		} else {
			slog.Debug("failed to extract video thumbnail",
				slog.String("id", snap.Id),
				slog.String("err", err.Error()),
			)
		}
	}

	return errors.New("no thumbnail available")
}
