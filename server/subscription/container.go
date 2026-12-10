package subscription

import (
	"github.com/urie96/yt-dlp-web-ui/subscription/domain"
	"github.com/urie96/yt-dlp-web-ui/subscription/task"

	bolt "go.etcd.io/bbolt"
)

func Container(db *bolt.DB, runner task.TaskRunner) domain.RestHandler {
	var (
		r = provideRepository(db)
		s = provideService(r, runner)
		h = provideHandler(s)
	)
	return h
}
