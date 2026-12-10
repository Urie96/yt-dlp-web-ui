> [!CAUTION]
> Unsupervised AI code is prohibited in this repo.

> [!NOTE]  
> Read before updating to v4
> Server v4 migration guide https://github.com/marcopiovanello/yt-dlp-web-ui/wiki/Migrate-to-v4

> [!NOTE]  
> A poll is up to decide the future of yt-dlp-web-ui frontend! If you're interested you can take part.  
> https://github.com/marcopiovanello/yt-dlp-web-ui/discussions/223

# yt-dlp Web UI

A not so terrible web ui for yt-dlp. 

High performance extendeable web ui and RPC server for yt-dlp with low impact on resources.

Created for the only purpose of *fetching* videos from my server/nas and monitor upcoming livestreams. 

The backend only exposes the API (REST + JSON-RPC); the frontend is a plain static build served by your webserver (nginx, Caddy, ...).

## Donate to yt-dlp-webui development
[PayPal](https://paypal.me/marcofw)

*Keeps the project alive!* 😃

## Community stuff
Feel free to join :)

[Discord](https://discord.gg/GZAX5FfGzE)

## Some screeshots
![image](https://github.com/user-attachments/assets/fc43a3fb-ecf9-449d-b5cb-5d5635020c00)
![image](https://github.com/user-attachments/assets/3210f6ac-0dd8-403c-b839-3c24ff7d7d00)
![image](https://github.com/user-attachments/assets/16450a40-cda6-4c8b-9d20-8ec36282f6ed)

## Video showcase
[app.webm](https://github.com/marcopiovanello/yt-dlp-web-ui/assets/35533749/91545bc4-233d-4dde-8504-27422cb26964)

## Settings

The currently avaible settings are:
-   Server address
-   Switch theme
-   Extract audio
-   Optional format selection
-   Override the output filename
-   Override the output path
-   Pass custom yt-dlp arguments (always available in the download dialog,
    validated against a server side whitelist)
-   Download queue (limit concurrent downloads)

## Format selection

This feature is disabled by default as this intended to be used to retrieve the best quality automatically.

To enable it just go to the settings page and enable the **Enable video/audio formats selection** flag!

## nginx example

```nginx
server {
    listen 80;
    server_name ytdlp.example.com;

    root /var/www/yt-dlp-web-ui;   # contents of frontend/dist
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # REST, JSON-RPC (HTTP + WebSocket), logs (WS/SSE), filebrowser, status...
    location ~ ^/(api|rpc|log|status|filebrowser|subscriptions|pipelines)/ {
        proxy_pass http://127.0.0.1:3033;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        client_max_body_size 20000m;
        proxy_read_timeout 3000;
    }
}
```

If the app is served from a sub-path, translate the prefix on the backend side,
e.g. `proxy_pass http://127.0.0.1:3033/;` inside a `location /yt-dlp/` block,
and set the sub-path in the UI settings.

## Configuration

Only one flag exists:

```sh
yt-dlp-webui --conf ./config.yml
```

Everything else lives in the YAML file (env vars prefixed with `APP_`, e.g.
`APP_SERVER_PORT=3033`, take precedence):

```yaml
server:
  host: 0.0.0.0
  port: 3033
  queue_size: 4          # concurrent downloads, minimum 2

paths:
  download_path: /downloads
  downloader_path: yt-dlp
  local_database_path: /var/lib/yt-dlp-web-ui
  js_runtime_path: "deno:/usr/bin/deno"

logging:
  enable_file_logging: false
  log_path: ./yt-dlp-webui.log
```

## Manual installation

The backend is a self-contained Go module in `server/` (entrypoint
`server/cmd/yt-dlp-webui`), the frontend lives in `frontend/`.

```sh
# build the backend (CGO not required)
cd server && go build -o ../yt-dlp-webui ./cmd/yt-dlp-webui

# optionally embed a version string shown in the UI
cd server && go build -ldflags "-X github.com/urie96/yt-dlp-web-ui/version.Version=$(git describe --tags --always)" \
  -o ../yt-dlp-webui ./cmd/yt-dlp-webui

# build the frontend, then serve frontend/dist with nginx
cd frontend && pnpm install && pnpm build
```

Runtime dependencies are `yt-dlp` and `ffmpeg` (plus an optional JS runtime for
yt-dlp, see `paths.js_runtime_path`).

## Extendable

You don't like the Material feel? Want to build your own frontend? We got you covered 🤠

The backend exposes a REST API (`/api/v1`, plus per-module routes) and a
**JSON-RPC** interface over `/rpc/http` (HTTP POST); those endpoints are the
contract, there is no separate specification file to keep in sync. Live download
state is pushed over Server-Sent Events on `GET /api/v1/events` (see below). The
frontend is completely decoupled: anything that can talk HTTP can drive the
backend.

### Live updates (`GET /api/v1/events`)

An `text/event-stream` that starts with the full state and then only sends what
changed:

```
retry: 3000

event: snapshot
data: [ { ...download }, ... ]

event: upsert
data: { ...download }

event: remove
data: { "id": "..." }
```

A `: keepalive` comment is sent every 15s.

Logs are streamed the same way on `GET /log/sse` (`event: log`, JSON encoded
line). It is a broadcast: every connected terminal gets every line, and a
client that cannot keep up only loses its own lines. Reconnecting (the browser does it
automatically) always ends with a fresh `snapshot`, so clients can treat it as a
cache resync. When proxying this endpoint, disable response buffering, e.g. in
nginx:

```nginx
location = /api/v1/events {
    proxy_pass http://127.0.0.1:3033;
    proxy_http_version 1.1;
    proxy_set_header Connection '';
    proxy_buffering off;
    proxy_read_timeout 1h;
}
```

## What yt-dlp-webui is not
`yt-dlp-webui` isn't your ordinary website where to download stuff from the internet, so don't try asking for links of where this is hosted. It's a self hosted platform for a Linux NAS.

## Troubleshooting
-   **It says that it isn't connected.**
    - In some circumstances, you must set the server ip address or hostname in the settings section (gear icon).
-   **The download  doesn't start.**
    - Simply, yt-dlp process takes a lot of time to fire up. (yt-dlp isn't fast especially if you have a lower-end/low-power NAS/server/desktop. Furthermore some yt-dlp builds are slower than others)
