package subscription

import (
	"sync"

	"github.com/urie96/yt-dlp-web-ui/subscription/domain"
	"github.com/urie96/yt-dlp-web-ui/subscription/repository"
	"github.com/urie96/yt-dlp-web-ui/subscription/rest"
	"github.com/urie96/yt-dlp-web-ui/subscription/service"
	"github.com/urie96/yt-dlp-web-ui/subscription/task"

	bolt "go.etcd.io/bbolt"
)

var (
	repo domain.Repository
	svc  domain.Service
	hand domain.RestHandler

	repoOnce sync.Once
	svcOnce  sync.Once
	handOnce sync.Once
)

func provideRepository(db *bolt.DB) domain.Repository {
	repoOnce.Do(func() {
		repo = repository.New(db)
	})
	return repo
}

func provideService(r domain.Repository, runner task.TaskRunner) domain.Service {
	svcOnce.Do(func() {
		svc = service.New(r, runner)
	})
	return svc
}

func provideHandler(s domain.Service) domain.RestHandler {
	handOnce.Do(func() {
		hand = rest.New(s)
	})
	return hand
}
