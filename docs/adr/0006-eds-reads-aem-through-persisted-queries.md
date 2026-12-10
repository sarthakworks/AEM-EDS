# ADR 0006: EDS reads AEM data through persisted queries on the same domain

- Status: accepted
- Date: 2026-12-10

## Context

Content-led EDS pages promote adventures whose data (title, activity, price, image) lives in AEM
Content Fragments and changes independently of the pages.

## Decision

- The `adventures` block calls `/graphql/execute.json/wknd-shared/adventures-all` or
  `adventures-by-activity` on the shared domain (route `aem-platform`): no CORS, one origin.
- Parameters are in the path (`;activity=Surfing`), so each configuration is its own cache entry.
  Requests are sent with `credentials: 'omit'`, keeping them identical for every visitor and
  cacheable by Dispatcher (`CACHE_GRAPHQL_PERSISTED_QUERIES`) and the CDN (`s-maxage=7200`).
- The block loads when it approaches the viewport, reserves space for the cards and falls back to a
  "Browse all adventures" link, so a slow or missing API never blocks the page or shifts the layout.

## Consequences

- Prices and availability can be stale for up to the query TTL; keep the TTL short for volatile data.
- On EDS preview hosts without AEM behind them the block shows its fallback.
- Personalised data must never use this path: it goes through a private API (ADR 0005).
