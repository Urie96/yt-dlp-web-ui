package rest

import (
	"github.com/urie96/yt-dlp-web-ui/internal/kv"
	"github.com/urie96/yt-dlp-web-ui/internal/queue"

	bolt "go.etcd.io/bbolt"
)

type ContainerArgs struct {
	DB  *bolt.DB
	MDB *kv.Store
	MQ  *queue.MessageQueue
}
