# ADR 0004: URL conventions on a shared domain

- Status: accepted
- Date: 2026-12-10

## Decision

- EDS routes are extensionless (`/magazine/western-australia`), as EDS serves them.
- AEM routes keep `.html` (`/adventures/bali-surf-camp.html`) without the `/content/wknd/us/en`
  prefix: Dispatcher maps public to internal paths, `resource.resolver.mapping` maps internal to
  public in links, and requests for internal URLs 301 to the public ones.
- Extensionless entry points (`/adventures`, `/account`) and legacy WKND URLs (`/us/en/...`) 301
  at the CDN to their canonical URL.
- The Content Fragment `slug` is the URL key of an adventure page; a page whose name differs gets a
  `sling:vanityPath` 301 (see `ski-touring-mont-blanc`).

## Why `.html` stays on AEM routes

Dispatcher caching and invalidation rely on extensions and `.stat` files, Core Components and RTE
links append `.html`, and stripping it safely needs custom link rewriting for every output path.
The mixed convention is invisible to visitors and keeps both platforms on their supported defaults.
