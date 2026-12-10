# Local development

The whole shared domain runs on a laptop at **http://localhost:8000**.

| Tier | URL | Started by |
|---|---|---|
| Edge (plays the Adobe-managed CDN) | http://localhost:8000 | `local-edge/dev.sh up` |
| Dispatcher (AEM SDK image, hot reload of `AEM/dispatcher/src`) | http://localhost:8081 | `local-edge/dev.sh up` |
| AEM Author | http://localhost:4502 | `local-edge/dev.sh aem-start author` |
| AEM Publish | http://localhost:4503 | `local-edge/dev.sh aem-start publish` |
| EDS (`aem up`, code from `eds/`, content from `eds/content` then aem.page) | http://localhost:3000 | `local-edge/dev.sh eds` |

## Prerequisites

- macOS or Linux, about 16 GB of free RAM, and free ports 3000, 4502, 4503, 8000 and 8081
  (`EDGE_PORT` and `DISPATCHER_PORT` change the last two)
- Java 21 and Maven 3.9.4+ (`brew install openjdk@21 maven`)
- Docker Desktop, running
- Node 20+ and the AEM CLI: `npm install -g @adobe/aem-cli`
- The AEM SDK zip (`aem-sdk-<version>.zip`) from the
  [Software Distribution portal](https://experience.adobe.com/#/downloads)

## First-time setup (new user)

All commands run from the repository root, in a terminal where `JAVA_HOME` points to Java 21.

1. Java 21 for this terminal (add it to your shell profile to keep it):
   ```bash
   export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
   ```
2. Unpack the AEM SDK into `.sdk/` (git-ignored, like the zip):
   ```bash
   mkdir -p .sdk/author .sdk/publish
   unzip -q aem-sdk-*.zip -d .sdk
   cp .sdk/aem-sdk-quickstart-*.jar .sdk/author/aem-author-p4502.jar
   cp .sdk/aem-sdk-quickstart-*.jar .sdk/publish/aem-publish-p4503.jar
   (cd .sdk && chmod +x aem-sdk-dispatcher-tools-*-unix.sh && ./aem-sdk-dispatcher-tools-*-unix.sh --target dispatcher-sdk)
   ```
3. Load the Dispatcher image into Docker once (Intel Macs and Linux x86: `amd64` instead of `arm64`):
   ```bash
   gunzip -c .sdk/dispatcher-sdk/lib/dispatcher-publish-arm64.tar.gz | docker load
   ```
   If the image tag is not `2.0.282`, set `AEM_DISPATCHER_IMAGE=adobe/aem-cs/dispatcher-publish:<tag>`.
4. Start AEM Author and Publish. The first start unpacks the jars and takes several minutes; wait
   until `local-edge/dev.sh status` shows `200` for both:
   ```bash
   local-edge/dev.sh aem-start all
   local-edge/dev.sh status
   ```
5. Build and install the AEM project on both instances:
   ```bash
   mvn clean install -PautoInstallSinglePackage,autoInstallSinglePackagePublish
   ```
6. Start EDS in a second terminal (keeps running):
   ```bash
   local-edge/dev.sh eds
   ```
7. Start the edge and Dispatcher, then check everything:
   ```bash
   local-edge/dev.sh up
   local-edge/dev.sh status
   local-edge/dev.sh smoke        # route ownership, redirects, cache scope, user A/B/anonymous
   ```
8. Open http://localhost:8000/ (EDS home), http://localhost:8000/adventures/bali-surf-camp.html
   (AEM page with the EDS header and footer) and sign in on http://localhost:8000/account.html: on
   `localhost` the form is prefilled with `asmith` / `asmith` (user B: `bwilson` / `bwilson`).

Stop everything with `local-edge/dev.sh down`, `local-edge/dev.sh aem-stop all` and Ctrl+C in the
EDS terminal. Afterwards, steps 4, 6 and 7 start it again. Set `AEM_SDK_HOME` if the SDK lives
outside `.sdk/`.

Resulting layout:

```text
AEM-EDS/
├── .sdk/
│   ├── author/aem-author-p4502.jar
│   ├── publish/aem-publish-p4503.jar
│   └── dispatcher-sdk/
├── AEM/
├── eds/
└── ...
```

## Day to day

| Change | Then |
|---|---|
| EDS code or `eds/content` page | Refresh the browser (files are read on every request; live reload is off, see below) |
| AEM code or content | `mvn clean install -PautoInstallSinglePackage,autoInstallSinglePackagePublish`, then `local-edge/dev.sh flush` (no flush agent locally) |
| `AEM/dispatcher/src` | Nothing: hot reload. Validate with `.sdk/dispatcher-sdk/bin/validate.sh AEM/dispatcher/src` (the static phase; its `httpd -t` phase needs a path without spaces, the running container already checks it) |
| `edge/routes.json` | `cd edge && npm run generate && npm test`, then `docker compose -f local-edge/docker-compose.yml restart edge` |

## Notes

- **Source labels**: on `localhost` every visible component is outlined and tagged with the system
  that rendered it (green EDS, red AEM, purple external) and where its data or images come from,
  e.g. `EDS · adventures block · data: AEM GraphQL`, `AEM · content fragment`, `External · image:
  wknd.site`. Hide them with the × in the legend or `?sources=off`; show them on other hosts with
  `?sources=on` (both remembered per browser). Implemented once in `eds/scripts/source-labels.js`,
  loaded by EDS pages (`loadDelayed`) and AEM pages (`aem-embed.js`); it draws an overlay and never
  changes the page layout.

- `aem up` serves `eds/content` pages first and proxies everything else to
  `main--wknd-eds--sarthakworks.aem.page` (`EDS_PREVIEW_URL` overrides it). Until that site exists,
  only the seed pages work.
- `local-edge/dev.sh eds` runs the AEM CLI from a disposable shadow folder
  (`~/.cache/wknd-hybrid/eds-dev`): the CLI only runs at a git repository root, and `eds/` is a
  folder of this repository. The shadow folder holds symlinks to `eds/` and a throwaway git
  repository (one empty commit, `origin` naming the EDS site, pushing disabled). Live reload cannot
  see edits through the symlinks, so it is turned off. Other AEM CLI commands go through the same
  folder: `local-edge/dev.sh eds content clone --all` writes into `eds/content`.
- External images in `eds/content` stay plain `<img>` locally; on aem.page they are ingested and
  delivered as `<picture>`. The hero, cards and columns blocks accept both.
- Calling `localhost:3000` directly bypasses the edge: AEM routes, persisted queries and the session
  API are only reachable through `localhost:8000`. That mirrors production, where the CDN is the
  only entry point.
- Sling sends browsers to the login page but answers other clients with a 401 challenge, so test
  protected pages with a browser user agent (the smoke test does).
