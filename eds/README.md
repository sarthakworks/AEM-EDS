# WKND on Edge Delivery Services

The EDS half of the WKND hybrid site: **AEM Publish and Edge Delivery Services on one domain, one
delivery owner per route.** The AEM half (`../AEM`), the route contract (`../edge`), the CDN
configuration (`../config`) and the documentation (`../docs`) live in the same repository.

This folder is published to EDS as the root of the mirror repository `sarthakworks/wknd-eds`
(AEM Code Sync); see `../docs/deployment.md`. Never install Code Sync on the parent repository.

| This repository owns | Notes |
|---|---|
| `/`, `/magazine/*`, `/about-us`, `/faqs`, `/campaigns/*` | Content-led routes, authored in Experience Workspace (da.live) |
| `/nav`, `/footer` | The global shell, also rendered on AEM pages through `<aem-embed>` |
| Code: `blocks/`, `scripts/`, `styles/`, `fonts/`, `icons/` | Served from the code bus to EDS **and** AEM pages |

## Environments

- Preview: https://main--wknd-eds--sarthakworks.aem.page/
- Live: https://main--wknd-eds--sarthakworks.aem.live/
- Production: the shared domain, through the Adobe-managed CDN of the AEM environment
- Local: http://localhost:3000 (`aem up`) and the shared domain at http://localhost:8000 (`../local-edge`)

## What is specific to this site

| File | Purpose |
|---|---|
| `scripts/aem-embed.js` | `<aem-embed>` web component ([aem.live/docs/aem-embed](https://www.aem.live/docs/aem-embed)): renders `/nav` and `/footer` with their block code inside a shadow root on AEM pages |
| `scripts/scripts.js` | Skips `loadPage()` when imported by the embed; **audience sections** (Section Metadata `audience: guests` / `members`) |
| `scripts/source-labels.js` | Development aid: tags each component with its source (EDS, AEM, external); on by default (never on Experience Workspace), `?sources=on/off` |
| `scripts/session.js` | The private region: reads `/account.session.json` from AEM Publish (`private, no-store`), neutral fallback |
| `blocks/header`, `blocks/footer` | Accept content handed over by the embed; the header greets signed-in members |
| `blocks/adventures` | Cards from AEM Content Fragments via GraphQL persisted queries on the same domain |
| `styles/` | WKND brand (Asar, Source Sans 3, `#ffea00`), variables on `:root, :host` for the embed |
| `content/` | Seed pages in Experience Workspace format (excluded from the code bus by `.hlxignore`) |

## Blocks

### Adventures

| Adventures |  |
|---|---|
| Activity | Surfing |
| Limit | 6 |

Both rows are optional (default: all adventures, 6 cards, maximum 24). Library page:
`content/docs/library/blocks/adventures.html`; edge cases: `content/drafts/adventures-edge.html`.

### Audience sections (no block)

Add Section Metadata `audience` = `guests` (shown by default) or `members` (shown to signed-in visitors
instead). Write `{givenName}` where the member's first name should appear. Only for non-sensitive
content: the HTML of both variants is public.

## Development

```sh
npm ci
npm run lint
npm test                       # unit tests (node:test) for non-trivial block logic
../local-edge/dev.sh eds       # aem up on http://localhost:3000 (refresh after edits)
```

`aem up` serves `./content` pages before proxying to `main--wknd-eds--sarthakworks.aem.page`. The
AEM CLI only runs at a git repository root, so `dev.sh eds` runs it from a disposable shadow
folder that links to this one (see `../docs/local-development.md`). AEM-backed features (adventures data, session) need the shared domain: run
`../local-edge/dev.sh up` and open http://localhost:8000.

## Content

Experience Workspace site `sarthakworks/wknd-eds`. To seed it from `./content`, follow step 4 of
`../docs/deployment.md`.
