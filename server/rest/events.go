package rest

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/urie96/yt-dlp-web-ui/internal"
	"github.com/urie96/yt-dlp-web-ui/internal/events"
)

// how often an idle connection is kept alive through proxies
const heartbeatInterval = 15 * time.Second

// Events streams download state changes as Server-Sent Events: a full
// snapshot on connect, then incremental upsert/remove events. Clients no
// longer need to poll.
func (h *Handler) Events() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "streaming unsupported", http.StatusInternalServerError)
			return
		}

		// subscribe before taking the snapshot so that nothing is lost between
		// the two: duplicated events are harmless, missing ones are not.
		subscription, unsubscribe := h.service.Events().Subscribe(64)
		defer unsubscribe()

		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")
		// disable proxy buffering (nginx honours this too)
		w.Header().Set("X-Accel-Buffering", "no")

		if _, err := fmt.Fprint(w, "retry: 3000\n\n"); err != nil {
			return
		}

		snapshot, err := h.service.Running(r.Context())
		if err != nil || snapshot == nil {
			snapshot = &[]internal.ProcessSnapshot{}
		}

		data, err := json.Marshal(snapshot)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		if err := writeEvent(w, events.Snapshot, data); err != nil {
			return
		}
		flusher.Flush()

		heartbeat := time.NewTicker(heartbeatInterval)
		defer heartbeat.Stop()

		for {
			select {
			case <-r.Context().Done():
				return

			case <-heartbeat.C:
				if _, err := fmt.Fprint(w, ": keepalive\n\n"); err != nil {
					return
				}
				flusher.Flush()

			case ev, ok := <-subscription:
				if !ok {
					// dropped because the client could not keep up: let it
					// reconnect and resync with a fresh snapshot
					return
				}

				if err := writeEvent(w, ev.Type, ev.Data); err != nil {
					return
				}
				flusher.Flush()
			}
		}
	}
}

func writeEvent(w io.Writer, eventType events.Type, data []byte) error {
	_, err := fmt.Fprintf(w, "event: %s\ndata: %s\n\n", eventType, data)
	return err
}
