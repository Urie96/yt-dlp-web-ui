package events

import (
	"testing"
	"time"
)

func TestSubscribeReceivesEvents(t *testing.T) {
	hub := NewHub()

	ch, cancel := hub.Subscribe(4)
	defer cancel()

	hub.Publish(Event{Type: Upsert, Data: []byte(`{"id":"1"}`)})

	select {
	case ev := <-ch:
		if ev.Type != Upsert {
			t.Fatalf("unexpected type %q", ev.Type)
		}
	case <-time.After(time.Second):
		t.Fatal("event not delivered")
	}
}

func TestCancelClosesChannel(t *testing.T) {
	hub := NewHub()

	ch, cancel := hub.Subscribe(1)
	cancel()
	cancel() // must be idempotent

	if _, ok := <-ch; ok {
		t.Fatal("channel should be closed")
	}

	if hub.Len() != 0 {
		t.Fatalf("expected no subscribers, got %d", hub.Len())
	}
}

func TestSlowSubscriberIsDropped(t *testing.T) {
	hub := NewHub()

	ch, cancel := hub.Subscribe(1)
	defer cancel()

	// fill the buffer, then overflow it
	hub.Publish(Event{Type: Upsert})
	hub.Publish(Event{Type: Upsert})

	// the channel is closed once the subscriber cannot keep up
	<-ch
	if _, ok := <-ch; ok {
		t.Fatal("expected channel to be closed")
	}

	if hub.Len() != 0 {
		t.Fatalf("expected no subscribers, got %d", hub.Len())
	}
}
