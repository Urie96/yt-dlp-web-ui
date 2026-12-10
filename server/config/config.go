package config

import (
	"os"
	"path/filepath"
	"sync"
)

type Config struct {
	Server  ServerConfig  `mapstructure:"server"`
	Logging LoggingConfig `mapstructure:"logging"`
	Paths   PathsConfig   `mapstructure:"paths"`
	path    string
}

type ServerConfig struct {
	Host      string `mapstructure:"host"`
	Port      int    `mapstructure:"port"`
	QueueSize int    `mapstructure:"queue_size"`
}

type LoggingConfig struct {
	LogPath           string `mapstructure:"log_path"`
	EnableFileLogging bool   `mapstructure:"enable_file_logging"`
}

type PathsConfig struct {
	DownloadPath      string `mapstructure:"download_path"`
	DownloaderPath    string `mapstructure:"downloader_path"`
	LocalDatabasePath string `mapstructure:"local_database_path"`
	JSRuntimePath     string `mapstructure:"js_runtime_path"`
}

var (
	instance     *Config
	instanceOnce sync.Once
)

func Instance() *Config {
	if instance == nil {
		instanceOnce.Do(func() {
			instance = &Config{}
		})
	}
	return instance
}

// Path of the directory containing the config file
func (c *Config) Dir() string { return filepath.Dir(c.path) }

// CookiesArgs returns the yt-dlp arguments needed to use the cookies file
// saved from the web UI, if it exists.
func (c *Config) CookiesArgs() []string {
	path := c.CookiesPath()

	info, err := os.Stat(path)
	if err != nil || !info.Mode().IsRegular() {
		return nil
	}

	return []string{"--cookies", path}
}

// Path of the yt-dlp netscape cookies file saved from the web UI
func (c *Config) CookiesPath() string {
	path := filepath.Join(c.Dir(), "cookies.txt")

	if abs, err := filepath.Abs(path); err == nil {
		return abs
	}

	return path
}

// Absolute path of the config file
func (c *Config) Path() string { return c.path }
