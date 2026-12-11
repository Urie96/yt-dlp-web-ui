package kv

import (
	"encoding/json"
	"errors"
	"log/slog"
	"sync"
	"time"

	"github.com/urie96/yt-dlp-web-ui/internal"
	"github.com/urie96/yt-dlp-web-ui/internal/downloaders"
	"github.com/urie96/yt-dlp-web-ui/internal/events"
	"github.com/urie96/yt-dlp-web-ui/internal/queue"

	bolt "go.etcd.io/bbolt"
)

var bucket = []byte("downloads")

// minimum delay between two pushes of the same batch of changes: yt-dlp emits
// several progress lines per second, clients only need a bounded refresh rate.
const pushInterval = 100 * time.Millisecond

// In-Memory Thread-Safe Key-Value Storage with optional persistence
type Store struct {
	db    *bolt.DB
	table map[string]downloaders.Downloader
	mu    sync.RWMutex

	hub    *events.Hub
	dirty  map[string]struct{}
	dirtyC chan struct{}
	dirtyM sync.Mutex
}

func NewStore(db *bolt.DB, snaptshotInteval time.Duration) (*Store, error) {
	// init bucket
	err := db.Update(func(tx *bolt.Tx) error {
		_, err := tx.CreateBucketIfNotExists(bucket)
		return err
	})
	if err != nil {
		return nil, err
	}

	s := &Store{
		db:     db,
		table:  make(map[string]downloaders.Downloader),
		hub:    events.NewHub(),
		dirty:  make(map[string]struct{}),
		dirtyC: make(chan struct{}, 1),
	}

	go s.notifyLoop()

	go func() {
		ticker := time.NewTicker(snaptshotInteval)
		for range ticker.C {
			s.Snapshot()
		}
	}()

	return s, err
}

// Get a process pointer given its id
func (m *Store) Get(id string) (downloaders.Downloader, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	entry, ok := m.table[id]
	if !ok {
		return nil, errors.New("no process found for the given key")
	}

	return entry, nil
}

// Store a pointer of a process and return its id
func (m *Store) Set(d downloaders.Downloader) string {
	// every state change of a tracked downloader is forwarded to the clients
	d.SetOnChange(func() { m.markDirty(d.GetId()) })

	m.mu.Lock()
	m.table[d.GetId()] = d
	m.mu.Unlock()

	m.markDirty(d.GetId())

	return d.GetId()
}

// Removes a process progress, given the process id
func (m *Store) Delete(id string) {
	m.mu.Lock()
	delete(m.table, id)
	m.mu.Unlock()

	m.db.Update(func(tx *bolt.Tx) error {
		b := tx.Bucket(bucket)
		b.Delete([]byte(id))
		return nil
	})

	data, err := json.Marshal(struct {
		Id string `json:"id"`
	}{Id: id})
	if err != nil {
		slog.Error("failed to encode remove event", slog.String("err", err.Error()))
		return
	}

	m.hub.Publish(events.Event{Type: events.Remove, Data: data})
}

// Events exposes the hub used to stream state changes to the clients.
func (m *Store) Events() *events.Hub { return m.hub }

// markDirty schedules a push for the given download: progress updates arrive
// in bursts, so they are coalesced by notifyLoop instead of being published
// one by one.
func (m *Store) markDirty(id string) {
	m.dirtyM.Lock()
	m.dirty[id] = struct{}{}
	m.dirtyM.Unlock()

	select {
	case m.dirtyC <- struct{}{}:
	default:
		// a wake up is already queued, notifyLoop will pick the id up
	}
}

func (m *Store) notifyLoop() {
	ticker := time.NewTicker(pushInterval)
	defer ticker.Stop()

	last := time.Time{}

	for {
		select {
		case <-ticker.C:
		case <-m.dirtyC:
			// throttle bursts: wait for the next tick instead of pushing now
			if time.Since(last) < pushInterval {
				continue
			}
		}

		if m.flushDirty() {
			last = time.Now()
		}
	}
}

// flushDirty pushes an upsert event for every changed download and reports
// whether something has been published.
func (m *Store) flushDirty() bool {
	m.dirtyM.Lock()
	if len(m.dirty) == 0 {
		m.dirtyM.Unlock()
		return false
	}

	ids := make([]string, 0, len(m.dirty))
	for id := range m.dirty {
		ids = append(ids, id)
	}
	m.dirty = make(map[string]struct{}, len(ids))
	m.dirtyM.Unlock()

	published := false

	for _, id := range ids {
		m.mu.RLock()
		d, ok := m.table[id]
		m.mu.RUnlock()

		if !ok {
			// deleted in the meantime, the remove event has been sent already
			continue
		}

		data, err := json.Marshal(d.Status())
		if err != nil {
			slog.Error("failed to encode download snapshot",
				slog.String("id", id),
				slog.String("err", err.Error()),
			)
			continue
		}

		m.hub.Publish(events.Event{Type: events.Upsert, Data: data})
		published = true
	}

	return published
}

func (m *Store) Keys() *[]string {
	var running []string

	m.mu.RLock()
	defer m.mu.RUnlock()

	for id := range m.table {
		running = append(running, id)
	}

	return &running
}

// Returns a slice of all currently stored processes progess
func (m *Store) All() *[]internal.ProcessSnapshot {
	m.mu.RLock()
	downloads := make([]downloaders.Downloader, 0, len(m.table))
	for _, v := range m.table {
		downloads = append(downloads, v)
	}
	m.mu.RUnlock()

	running := make([]internal.ProcessSnapshot, 0, len(downloads))
	for _, d := range downloads {
		running = append(running, d.Status())
	}

	return &running
}

// Restore a persisted state
func (m *Store) Restore(mq *queue.MessageQueue) {
	m.mu.Lock()
	defer m.mu.Unlock()

	var snapshot []internal.ProcessSnapshot

	m.db.View(func(tx *bolt.Tx) error {
		b := tx.Bucket(bucket)
		return b.ForEach(func(k, v []byte) error {
			var snap internal.ProcessSnapshot
			if err := json.Unmarshal(v, &snap); err != nil {
				return err
			}
			snapshot = append(snapshot, snap)
			return nil
		})
	})

	for _, snap := range snapshot {
		var restored downloaders.Downloader
		if snap.DownloaderName == "generic" {
			d := downloaders.NewGenericDownload("", []string{})
			err := d.RestoreFromSnapshot(&snap)
			if err != nil {
				continue
			}
			restored = d
			restored.SetOnChange(func() { m.markDirty(restored.GetId()) })
			m.table[snap.Id] = restored

			// only jobs that were still in flight when the state was saved are
			// queued again: re-running a finished (or failed) download would
			// download it twice or replay an error the user already saw
			if !restored.IsCompleted() && isInFlight(restored) {
				mq.Publish(restored)
			}
		}
	}
}

func (m *Store) Snapshot() error {
	slog.Debug("snapshotting downloads state")

	running := m.All()

	return m.db.Update(func(tx *bolt.Tx) error {
		b := tx.Bucket(bucket)
		for _, v := range *running {
			data, err := json.Marshal(v)
			if err != nil {
				return err
			}
			if err := b.Put([]byte(v.Id), data); err != nil {
				return err
			}
		}
		return nil
	})
}

// isInFlight reports whether a restored download still needs to run: pending
// jobs were queued when the state was saved, downloading ones were cut short.
func isInFlight(d downloaders.Downloader) bool {
	switch d.Status().Progress.Status {
	case internal.StatusPending, internal.StatusDownloading:
		return true
	default:
		return false
	}
}
