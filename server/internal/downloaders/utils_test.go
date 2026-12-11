package downloaders

import (
	"slices"
	"testing"

	"github.com/urie96/yt-dlp-web-ui/common"
	"github.com/urie96/yt-dlp-web-ui/internal"
)

// the argument list persisted by older versions: the URL followed by the flags
// this server always passes, the user's ones and --no-exec
var legacyArgs = []string{
	"https://example.com/view?viewkey=abc",
	"--newline",
	"--no-colors",
	"--no-playlist",
	"--progress-template", `download:{"eta":%(progress.eta)s}`,
	"--progress-template", `postprocess:{"filepath":"%(info.filepath)s"}`,
	"--js-runtimes", "deno",
	"--remote-components", "ejs:github",
	"-f", "bestvideo+bestaudio",
	"--cookies", "/var/lib/yt-dlp-web-ui/cookies.txt",
	"-o", "/downloads/%(title)s.%(ext)s",
	"--no-exec",
}

func TestLegacyExecArgs(t *testing.T) {
	if !legacyExecArgs(legacyArgs) {
		t.Fatal("expected the persisted command line to be detected as legacy")
	}

	if legacyExecArgs([]string{"-f", "best"}) {
		t.Fatal("user params must not be treated as a legacy command line")
	}
}

func TestStripServerArgsKeepsUserArgs(t *testing.T) {
	got := stripServerArgs(legacyArgs)

	if want := []string{"-f", "bestvideo+bestaudio"}; !slices.Equal(got, want) {
		t.Fatalf("unexpected stripped params: got %v want %v", got, want)
	}
}

func TestRestoredLegacySnapshotPassesSanitizer(t *testing.T) {
	d := NewGenericDownload("", nil)

	snap := internal.ProcessSnapshot{
		Id:       "abc",
		Info:     common.DownloadMetadata{URL: "https://example.com/view?viewkey=abc"},
		Params:   legacyArgs,
		Progress: internal.DownloadProgress{Status: internal.StatusDownloading},
	}

	if err := d.RestoreFromSnapshot(&snap); err != nil {
		t.Fatalf("failed to restore: %v", err)
	}

	params, err := argsSanitizer(d.(*GenericDownloader).params())
	if err != nil {
		t.Fatalf("restored params rejected by the sanitizer: %v", err)
	}

	if want := []string{"-f", "bestvideo+bestaudio"}; !slices.Equal(params, want) {
		t.Fatalf("unexpected params: got %v want %v", params, want)
	}
}

func TestRestoreKeepsCompletedState(t *testing.T) {
	d := NewGenericDownload("", nil)

	snap := internal.ProcessSnapshot{
		Id:        "abc",
		Info:      common.DownloadMetadata{URL: "https://example.com/view?viewkey=abc"},
		Progress:  internal.DownloadProgress{Status: internal.StatusCompleted},
		Completed: true,
	}

	if err := d.RestoreFromSnapshot(&snap); err != nil {
		t.Fatalf("failed to restore: %v", err)
	}

	if !d.IsCompleted() {
		t.Fatal("a restored completed download must stay completed")
	}

	if d.Status().Completed != true {
		t.Fatal("snapshot must report the completed state")
	}
}
