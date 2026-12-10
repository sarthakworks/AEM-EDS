# WKND hybrid: AEM Publish and Edge Delivery Services on one domain

A reference implementation of the deck *Adapting Rendering Strategies to AEM and Edge Delivery
Services*: **choose the delivery model per route, keep one owner per route, keep the shared shell
cacheable and isolate the user-specific part.** One repository holds both owners
([ADR 0007](adr/0007-single-repository.md)):

| Folder | Owns | Deploys with |
|---|---|---|
| `AEM/` (fork of `adobe/aem-guides-wknd`) | AEM Sites code and content, Dispatcher | Cloud Manager full-stack and web tier pipelines (root `pom.xml` aggregates `AEM/`) |
| `eds/` (from `adobe/aem-boilerplate`) | EDS code (blocks, styles, global nav and footer, `aem-embed`) and seed content | Mirror of `eds/` to `sarthakworks/wknd-eds` with AEM Code Sync; content in Experience Workspace (da.live) |
| `edge/`, `config/` | Route contract and the generated CDN rules (`config/cdn.yaml`) | Cloud Manager config pipeline |
| `local-edge/`, `docs/` | Local domain (edge + Dispatcher), runbooks and decisions | Not deployed |

## Route ownership

| Route family | Owner | Why | Cache scope |
|---|---|---|---|
| `/`, `/magazine/*`, `/about-us`, `/faqs`, `/campaigns/*` | EDS | Content-led, same for everyone, SEO-critical, authored by marketing | Shared (CDN, push invalidation on publish) |
| `/nav`, `/footer`, `/fragments/*`, `/scripts/*`, `/styles/*`, `/blocks/*`, `/icons/*`, `/fonts/*`, `media_*`, `/.rum/*` | EDS | Global shell and code, also used by AEM pages | Shared |
| `/adventures.html`, `/adventures/*` | AEM Publish | Content-Fragment-driven catalogue, MSM/i18n, complex components | Shared (Dispatcher + CDN, 5 min) |
| `/account.html`, `/account/*`, `/account.session.json` | AEM Publish | Closed user group, sign-in, user-specific API | **Private, no-store** everywhere |
| `/content/*`, `/etc.clientlibs/*`, `/graphql/*`, `/system/*`, ... (everything else) | AEM Publish (default origin) | AEM delivery paths: DAM, clientlibs, persisted queries, login | Per path |

The contract lives in [`edge/routes.json`](../edge/routes.json) and is the single source for the
production CDN rules and the local edge. See [route-contract.md](route-contract.md).

```mermaid
flowchart LR
  B[Browser] --> CDN["Adobe-managed CDN<br/>config/cdn.yaml<br/>(local: nginx edge :8000)"]
  CDN -- "/, /magazine, /about-us, /faqs, /campaigns,<br/>/nav, /footer, /scripts, /blocks ..." --> EDS["Edge Delivery Services<br/>main--wknd-eds--sarthakworks.aem.live<br/>(local: aem up :3000)"]
  CDN -- "default: /adventures, /account,<br/>/content, /graphql, /etc.clientlibs ..." --> D["Dispatcher<br/>(local: SDK image :8081)"]
  D --> P["AEM Publish<br/>(local SDK :4503)"]
  DA["Experience Workspace<br/>da.live"] -. preview / publish .-> EDS
  A["AEM Author<br/>(local SDK :4502)"] -. replicate .-> P
```

## How the two stacks work together

- **Global header and footer are authored once in EDS** (`/nav`, `/footer`) and rendered on AEM
  pages through the `wknd/components/eds-embed` component (the `<aem-embed>` web component from
  the EDS code bus, in a shadow root). See [ADR 0003](adr/0003-global-shell-owned-by-eds.md).
- **EDS pages read AEM data**: the `adventures` block calls GraphQL persisted queries on the
  same domain, without cookies, so the response is shared and cached by Dispatcher and the CDN.
  See [ADR 0006](adr/0006-eds-reads-aem-through-persisted-queries.md).
- **Personalisation without leaks**: pages stay public and cacheable; the user-specific part
  comes from `/account.session.json` (`private, no-store`) and is rendered in the browser with a
  neutral fallback. See [caching-and-personalisation.md](caching-and-personalisation.md).

## Documents

- [route-contract.md](route-contract.md): how routing is defined, generated and checked; how to move a route
- [caching-and-personalisation.md](caching-and-personalisation.md): cache matrix, private region, user A/B test
- [local-development.md](local-development.md): run the whole domain on a laptop
- [deployment.md](deployment.md): Cloud Manager, EDS and Experience Workspace setup
- Architecture decision records:
  [0001 route contract at the CDN](adr/0001-route-contract-at-the-cdn.md),
  [0002 Experience Workspace for EDS content](adr/0002-experience-workspace-for-eds-content.md),
  [0003 global shell owned by EDS](adr/0003-global-shell-owned-by-eds.md),
  [0004 URL conventions](adr/0004-url-conventions.md),
  [0005 public shell, private region](adr/0005-public-shell-private-region.md),
  [0006 EDS reads AEM through persisted queries](adr/0006-eds-reads-aem-through-persisted-queries.md),
  [0007 single repository](adr/0007-single-repository.md)

## Release checklist (from the deck)

A route is ready to release when the team can answer, for that route: where its HTML is produced,
which data may be shared, and how a withdrawn fragment disappears from every cache. In practice:

1. The route is in `edge/routes.json` with an owner and an example URL, and `npm test` passes in `edge/`.
2. Its cache scope is in the matrix of [caching-and-personalisation.md](caching-and-personalisation.md).
3. `local-edge/dev.sh smoke` passes, including the user A, user B, anonymous checks.
4. Canonicals, redirects and sitemaps are coordinated across both owners (see route-contract.md).
