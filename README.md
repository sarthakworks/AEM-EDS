# AEM-EDS: WKND on AEM Publish and Edge Delivery Services, one domain

Reference implementation of *Adapting Rendering Strategies to AEM and Edge Delivery Services*:
**choose the delivery model per route, keep one owner per route, keep the shared shell cacheable
and isolate the user-specific part.** WKND is served by two delivery owners on one domain:

| Route family | Owner | Code |
|---|---|---|
| `/`, `/magazine/*`, `/about-us`, `/faqs`, `/campaigns/*`, global header and footer | Edge Delivery Services | [`eds/`](eds/) |
| `/adventures/*`, `/account/*` (members area, session API), AEM delivery paths | AEM Publish + Dispatcher | [`AEM/`](AEM/) |

## Repository layout

```text
AEM-EDS/
├── AEM/            AEM Sites project (fork of adobe/aem-guides-wknd): core, ui.*, all, dispatcher
├── eds/            Edge Delivery Services project (from adobe/aem-boilerplate) + seed content
├── edge/           Route contract (routes.json): generates config/cdn.yaml and the local edge
├── config/         Cloud Manager config pipeline: cdn.yaml (generated) for the Adobe-managed CDN
├── local-edge/     Local CDN (nginx) + Dispatcher (docker compose), dev.sh, smoke test
├── docs/           Architecture, decision records, runbooks
├── pom.xml         Repository reactor for Cloud Manager (builds AEM/)
├── .cloudmanager/  Cloud Manager build settings (Java 21)
└── .sdk/           AEM SDK, not versioned (see docs/local-development.md)
```

**Run it locally:** follow [docs/local-development.md → First-time setup](docs/local-development.md#first-time-setup-new-user).
For the architecture, start with [docs/README.md](docs/README.md).

```bash
local-edge/dev.sh status      # AEM author/publish, EDS, Dispatcher, edge
local-edge/dev.sh smoke       # route ownership, redirects, cache scope, user A/B/anonymous
```

## Upstream baselines

| Folder | Upstream | Base commit |
|---|---|---|
| `AEM/` | https://github.com/adobe/aem-guides-wknd | `503c333` |
| `eds/` | https://github.com/adobe/aem-boilerplate | `c2430d2` |

To compare with or pull from upstream, fetch it into a scratch clone and diff the folder, for
example `git diff --no-index <clone> AEM`.

## License

Apache License 2.0 ([LICENSE](LICENSE)), except third-party parts that keep their own licence:
`AEM/` is MIT (from aem-guides-wknd), `eds/` is Apache-2.0 (from aem-boilerplate) and the fonts in
`eds/fonts/` are SIL OFL 1.1. See [NOTICE](NOTICE).
