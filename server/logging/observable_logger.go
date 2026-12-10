package logging

import (
	"context"
	"sync"
)

// how many lines a lagging subscriber can queue before losing them
const subscriberBuffer = 128

/*
Logger implementation using the observable pattern.
Implements io.Writer interface.

Every subscriber gets its own buffered channel: a connected terminal never
steals lines from another one, and logging never blocks nor fails because a
client is slow.
*/
type ObservableLogger struct {
	mu   sync.RWMutex
	subs map[chan string]struct{}
}

func NewObservableLogger() *ObservableLogger {
	return &ObservableLogger{
		subs: make(map[chan string]struct{}),
	}
}

func (o *ObservableLogger) Write(p []byte) (n int, err error) {
	// slog reuses its buffer once Write returns, the line must be copied
	line := string(p)

	o.mu.RLock()
	for ch := range o.subs {
		select {
		case ch <- line:
		default:
			// drop for this subscriber only: losing a log line is better than
			// blocking the whole application on a slow client
		}
	}
	o.mu.RUnlock()

	return len(p), nil
}

// Observe registers a subscriber. The channel is closed when the context is
// done.
func (o *ObservableLogger) Observe(ctx context.Context) <-chan string {
	lines := make(chan string, subscriberBuffer)

	o.mu.Lock()
	o.subs[lines] = struct{}{}
	o.mu.Unlock()

	go func() {
		<-ctx.Done()

		o.mu.Lock()
		delete(o.subs, lines)
		o.mu.Unlock()

		close(lines)
	}()

	return lines
}
