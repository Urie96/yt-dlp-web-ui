package kv

import (
	"encoding/json"
	"path/filepath"
	"testing"
	"time"

	"github.com/urie96/yt-dlp-web-ui/internal"
	"github.com/urie96/yt-dlp-web-ui/internal/downloaders"
	"github.com/urie96/yt-dlp-web-ui/internal/events"

	bolt "go.etcd.io/bbolt"
)

func newTestStore(t *testing.T) *Store {
	t.Helper()

	db, err := bolt.Open(filepath.Join(t.TempDir(), "test.db"), 0600, nil)
	if err != nil {
		t.Fatalf("failed to open db: %v", err)
	}
	t.Cleanup(func() { db.Close() })

	store, err := NewStore(db, time.Hour)
	if err != nil {
		t.Fatalf("failed to create store: %v", err)
	}

	return store
}

func waitEvent(t *testing.T, ch <-chan events.Event) events.Event {
	t.Helper()

	select {
	case ev, ok := <-ch:
		if !ok {
			t.Fatal("subscription closed")
		}
		return ev
	case <-time.After(2 * time.Second):
		t.Fatal("no event received")
		return events.Event{}
	}
}

func TestStorePublishesUpsertsAndRemoves(t *testing.T) {
	store := newTestStore(t)

	ch, cancel := store.Events().Subscribe(16)
	defer cancel()

	d := downloaders.NewGenericDownload("https://example.com/v", nil)
	store.Set(d)

	ev := waitEvent(t, ch)
	if ev.Type != events.Upsert {
		t.Fatalf("expected upsert, got %q", ev.Type)
	}

	// state changes are pushed as they happen
	d.SetProgress(internal.DownloadProgress{
		Status:     internal.StatusDownloading,
		Percentage: "42%",
	})

	deadline := time.After(2 * time.Second)
	for {
		select {
		case ev := <-ch:
			var snap internal.ProcessSnapshot
			if err := json.Unmarshal(ev.Data, &snap); err != nil {
				t.Fatalf("invalid payload: %v", err)
			}
			if snap.Progress.Percentage == "42%" {
				goto removed
			}
		case <-deadline:
			t.Fatal("progress change not pushed")
		}
	}

removed:
	store.Delete(d.GetId())

	for {
		ev := waitEvent(t, ch)
		if ev.Type == events.Remove {
			return
		}
	}
}

func TestStoreSkipsDeletedDownloads(t *testing.T) {
	store := newTestStore(t)

	ch, cancel := store.Events().Subscribe(16)
	defer cancel()

	d := downloaders.NewGenericDownload("https://example.com/v", nil)
	store.Set(d)
	waitEvent(t, ch) // upsert

	store.Delete(d.GetId())
	if ev := waitEvent(t, ch); ev.Type != events.Remove {
		t.Fatalf("expected remove, got %q", ev.Type)
	}

	// a late progress update for a deleted download must not resurrect it
	d.SetProgress(internal.DownloadProgress{Percentage: "99%"})

	select {
	case ev := <-ch:
		t.Fatalf("unexpected event after delete: %q", ev.Type)
	case <-time.After(300 * time.Millisecond):
	}
}
