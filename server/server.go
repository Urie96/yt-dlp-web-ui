// a stupid package name...
package server

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/rpc"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/cors"
	"github.com/urie96/yt-dlp-web-ui/config"
	"github.com/urie96/yt-dlp-web-ui/filebrowser"
	"github.com/urie96/yt-dlp-web-ui/internal/kv"
	"github.com/urie96/yt-dlp-web-ui/internal/pipeline"
	"github.com/urie96/yt-dlp-web-ui/internal/queue"
	"github.com/urie96/yt-dlp-web-ui/logging"
	"github.com/urie96/yt-dlp-web-ui/rest"
	ytdlpRPC "github.com/urie96/yt-dlp-web-ui/rpc"
	"github.com/urie96/yt-dlp-web-ui/status"
	"github.com/urie96/yt-dlp-web-ui/subscription"
	"github.com/urie96/yt-dlp-web-ui/subscription/task"

	bolt "go.etcd.io/bbolt"
)

type serverConfig struct {
	mdb        *kv.Store
	db         *bolt.DB
	mq         *queue.MessageQueue
	taskRunner task.TaskRunner
}

// TODO: change scope
var observableLogger = logging.NewObservableLogger()

func Run(ctx context.Context) error {
	dbPath := filepath.Join(config.Instance().Paths.LocalDatabasePath, "bolt.db")

	boltdb, err := bolt.Open(dbPath, 0600, nil)
	if err != nil {
		return err
	}

	mdb, err := kv.NewStore(boltdb, time.Second*15)
	if err != nil {
		return err
	}

	logWriters := []io.Writer{
		os.Stdout,
		observableLogger, // for web-ui
	}

	conf := config.Instance()

	// file based logging
	if conf.Logging.EnableFileLogging {
		logger, err := logging.NewRotableLogger(conf.Logging.LogPath)
		if err != nil {
			return err
		}

		defer logger.Rotate()

		go func() {
			for {
				time.Sleep(time.Hour * 24)
				logger.Rotate()
			}
		}()

		logWriters = append(logWriters, logger)
	}

	logger := slog.New(slog.NewTextHandler(io.MultiWriter(logWriters...), &slog.HandlerOptions{
		Level: slog.LevelInfo, // TODO: detect when launched in debug mode -> slog.LevelDebug
	}))

	// make the new logger the default one with all the new writers
	slog.SetDefault(logger)

	mq, err := queue.NewMessageQueue()
	if err != nil {
		return err
	}
	mq.SetupConsumers()
	go mdb.Restore(mq)

	cronTaskRunner := task.NewCronTaskRunner(mq, mdb)
	go cronTaskRunner.Spawner(ctx)

	scfg := serverConfig{
		mdb:        mdb,
		db:         boltdb,
		mq:         mq,
		taskRunner: cronTaskRunner,
	}

	srv := newServer(scfg)

	go gracefulShutdown(ctx, srv, &scfg)

	var (
		network = "tcp"
		address = fmt.Sprintf("%s:%d", conf.Server.Host, conf.Server.Port)
	)

	// support unix sockets
	if strings.HasPrefix(conf.Server.Host, "/") {
		network = "unix"
		address = conf.Server.Host
	}

	listener, err := net.Listen(network, address)
	if err != nil {
		slog.Error("failed to listen", slog.String("err", err.Error()))
		return err
	}

	slog.Info("yt-dlp-webui started", slog.String("address", address))

	if err := srv.Serve(listener); err != nil {
		slog.Warn("http server stopped", slog.String("err", err.Error()))
	}

	return nil
}

func newServer(c serverConfig) *http.Server {
	// archiver.Register(c.db)
	service := ytdlpRPC.Container(c.mdb, c.mq)
	rpc.Register(service)

	r := chi.NewRouter()

	corsMiddleware := cors.New(cors.Options{
		AllowedOrigins: []string{"*"},
		AllowedMethods: []string{
			http.MethodHead,
			http.MethodGet,
			http.MethodPost,
			http.MethodPut,
			http.MethodPatch,
			http.MethodDelete,
		},
		AllowedHeaders:   []string{"*"},
		AllowCredentials: true,
	})

	r.Use(corsMiddleware.Handler)
	// use in dev
	// r.Use(middleware.Logger)

	// Filebrowser routes
	r.Route("/filebrowser", func(r chi.Router) {
		r.Post("/downloaded", filebrowser.ListDownloaded)
		r.Post("/delete", filebrowser.DeleteFile)
		r.Get("/d/{id}", filebrowser.DownloadFile)
		r.Get("/v/{id}", filebrowser.SendFile)
		r.Get("/t/{id}", filebrowser.ThumbnailFile)
		r.Get("/bulk", filebrowser.BulkDownload(c.mdb))
	})

	// RPC handlers
	r.Route("/rpc", ytdlpRPC.ApplyRouter())

	// REST API handlers
	r.Route("/api/v1", rest.ApplyRouter(&rest.ContainerArgs{
		DB:  c.db,
		MDB: c.mdb,
		MQ:  c.mq,
	}))

	// Logging
	r.Route("/log", logging.ApplyRouter(observableLogger))

	// Status
	r.Route("/status", status.ApplyRouter(c.mdb))

	// Subscriptions
	r.Route("/subscriptions", subscription.Container(c.db, c.taskRunner).ApplyRouter())

	// Pipelines
	r.Route("/pipelines", func(r chi.Router) {
		h := pipeline.NewRestHandler(c.db)
		r.Get("/id/{id}", h.GetPipeline)
		r.Get("/all", h.GetAllPipelines)
		r.Post("/", h.SavePipeline)
		r.Delete("/id/{id}", h.DeletePipeline)
	})

	return &http.Server{Handler: r}
}

func gracefulShutdown(ctx context.Context, srv *http.Server, cfg *serverConfig) {
	<-ctx.Done()
	slog.Info("shutdown signal received")

	defer func() {
		cfg.mdb.Snapshot()
		cfg.db.Close()
		srv.Shutdown(context.Background())
	}()
}
