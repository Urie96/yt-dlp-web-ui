package rest

import (
	"github.com/go-chi/chi/v5"
)

func Container(args *ContainerArgs) *Handler {
	var (
		service = ProvideService(args)
		handler = ProvideHandler(service)
	)
	return handler
}

func ApplyRouter(args *ContainerArgs) func(chi.Router) {
	h := Container(args)

	return func(r chi.Router) {
		r.Post("/exec", h.Exec())
		r.Post("/execPlaylist", h.ExecPlaylist())
		r.Get("/running", h.Running())
		r.Get("/events", h.Events())
		r.Get("/thumbnails/{id}", h.Thumbnail())
		r.Get("/version", h.GetVersion())
		r.Get("/cookies", h.GetCookies())
		r.Post("/cookies", h.SetCookies())
		r.Delete("/cookies", h.DeleteCookies())
		r.Post("/template", h.AddTemplate())
		r.Patch("/template", h.UpdateTemplate())
		r.Get("/template/all", h.GetTemplates())
		r.Delete("/template/{id}", h.DeleteTemplate())
	}
}
