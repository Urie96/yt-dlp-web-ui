// Package events implements a tiny fan-out hub used to push download state
// changes to connected clients (SSE) instead of having them poll for snapshots.
package events

import "sync"

type Type string

const (
	// Snapshot replaces the whole client-side state.
	Snapshot Type = "snapshot"
	// Upsert adds or replaces a single download.
	Upsert Type = "upsert"
	// Remove deletes a single download by id.
	Remove Type = "remove"
)

// Event carries an already encoded JSON payload so that it can be shared by
// every subscriber without re-marshalling.
type Event struct {
	Type Type
	Data []byte
}

type Hub struct {
	mu   sync.RWMutex
	subs map[chan Event]struct{}
}

func NewHub() *Hub {
	return &Hub{subs: make(map[chan Event]struct{})}
}

// Subscribe returns a channel of events and the function used to detach it.
// The channel is closed when the subscriber is dropped (either because it
// unsubscribed or because it could not keep up with the stream).
func (h *Hub) Subscribe(buffer int) (<-chan Event, func()) {
	if buffer <= 0 {
		buffer = 32
	}

	ch := make(chan Event, buffer)

	h.mu.Lock()
	h.subs[ch] = struct{}{}
	h.mu.Unlock()

	var once sync.Once
	cancel := func() {
		once.Do(func() {
			h.mu.Lock()
			// the hub may have dropped this subscriber already
			if _, ok := h.subs[ch]; ok {
				delete(h.subs, ch)
				close(ch)
			}
			h.mu.Unlock()
		})
	}

	return ch, cancel
}

// Publish delivers the event to every subscriber without blocking. A
// subscriber that cannot keep up is disconnected: it will reconnect and get a
// fresh full snapshot, which is cheaper than buffering without bounds.
func (h *Hub) Publish(e Event) {
	var dropped []chan Event

	h.mu.RLock()
	for ch := range h.subs {
		select {
		case ch <- e:
		default:
			dropped = append(dropped, ch)
		}
	}
	h.mu.RUnlock()

	if len(dropped) == 0 {
		return
	}

	h.mu.Lock()
	for _, ch := range dropped {
		if _, ok := h.subs[ch]; !ok {
			continue
		}
		delete(h.subs, ch)
		close(ch)
	}
	h.mu.Unlock()
}

// Len reports the number of connected subscribers.
func (h *Hub) Len() int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	return len(h.subs)
}
