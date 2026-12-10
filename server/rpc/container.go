package rpc

import (
	"github.com/go-chi/chi/v5"
	"github.com/urie96/yt-dlp-web-ui/internal/kv"
	"github.com/urie96/yt-dlp-web-ui/internal/queue"
)

// Dependency injection container.
func Container(db *kv.Store, mq *queue.MessageQueue) *Service {
	return &Service{
		db: db,
		mq: mq,
	}
}

// RPC service must be registered before applying this router!
func ApplyRouter() func(chi.Router) {
	return func(r chi.Router) {
		r.Post("/http", Post)
	}
}
