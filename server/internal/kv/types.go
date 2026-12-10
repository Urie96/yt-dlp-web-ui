package kv

import "github.com/urie96/yt-dlp-web-ui/internal"

// struct representing the current status of the memoryDB
// used for serializaton/persistence reasons
type Session struct {
	Processes []internal.ProcessSnapshot `json:"processes"`
}
