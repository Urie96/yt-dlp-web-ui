// Package version exposes the version of the running server.
package version

import (
	"runtime/debug"
	"strings"
)

// Version is meant to be stamped at build time:
//
//	go build -ldflags "-X github.com/urie96/yt-dlp-web-ui/version.Version=4.1.0"
var Version string

// Get returns the build stamped version, the module version when the binary
// was installed as a module, or "dev" for a plain local build.
func Get() string {
	if v := strings.TrimSpace(Version); v != "" {
		return strings.TrimPrefix(v, "v")
	}

	info, ok := debug.ReadBuildInfo()
	if !ok {
		return "dev"
	}

	v := strings.TrimPrefix(info.Main.Version, "v")
	if v == "" || v == "(devel)" {
		return "dev"
	}

	return v
}
