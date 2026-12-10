package logging

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
)

// how often an idle stream is kept alive through proxies
const heartbeatInterval = 15 * time.Second

func sse(logger *ObservableLogger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "SSE not supported", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")
		// disable proxy buffering (nginx honours this too)
		w.Header().Set("X-Accel-Buffering", "no")

		logs := logger.Observe(r.Context())

		// complete the handshake right away: the client can show "connected"
		// even while the server is idle, and proxies flush the headers
		if _, err := fmt.Fprint(w, "retry: 3000\n\n: connected\n\n"); err != nil {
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

			case line, ok := <-logs:
				if !ok {
					return
				}

				// json.Marshal escapes newlines: the payload stays on one line
				data, err := json.Marshal(line)
				if err != nil {
					continue
				}

				if _, err := fmt.Fprintf(w, "event: log\ndata: %s\n\n", data); err != nil {
					return
				}
				flusher.Flush()
			}
		}
	}
}

func ApplyRouter(logger *ObservableLogger) func(chi.Router) {
	return func(r chi.Router) {
		r.Get("/sse", sse(logger))
	}
}
