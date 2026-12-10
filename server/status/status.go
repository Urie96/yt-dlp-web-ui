package status

import (
	"github.com/go-chi/chi/v5"
	"github.com/urie96/yt-dlp-web-ui/internal/kv"
	"github.com/urie96/yt-dlp-web-ui/status/repository"
	"github.com/urie96/yt-dlp-web-ui/status/rest"
	"github.com/urie96/yt-dlp-web-ui/status/service"
)

func ApplyRouter(mdb *kv.Store) func(chi.Router) {
	var (
		r = repository.New(mdb)
		s = service.New(r)
		h = rest.New(s)
	)

	return func(r chi.Router) {
		r.Get("/", h.Status())
	}
}
