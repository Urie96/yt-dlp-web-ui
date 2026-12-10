package service

import (
	"context"
	"sync"

	"github.com/urie96/yt-dlp-web-ui/status/domain"
)

type Service struct {
	repository domain.Repository
}

// Version implements domain.Status.
func (s *Service) Status(ctx context.Context) (*domain.Status, error) {
	var (
		wg          sync.WaitGroup
		pending     int
		downloading int
		completed   int
		speed       int64
	)

	wg.Add(4)

	go func() {
		pending = s.repository.Pending(ctx)
		wg.Done()
	}()

	go func() {
		downloading = s.repository.Downloading(ctx)
		wg.Done()
	}()

	go func() {
		completed = s.repository.Completed(ctx)
		wg.Done()
	}()

	go func() {
		speed = s.repository.DownloadSpeed(ctx)
		wg.Done()
	}()

	wg.Wait()

	return &domain.Status{
		Downloading:   downloading,
		Pending:       pending,
		Completed:     completed,
		DownloadSpeed: int(speed),
	}, nil
}

func New(repository domain.Repository) domain.Service {
	return &Service{
		repository: repository,
	}
}
