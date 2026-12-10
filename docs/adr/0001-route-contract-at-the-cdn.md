# ADR 0001: One route contract, enforced at the CDN

- Status: accepted
- Date: 2026-12-10

## Context

AEM Publish (Dispatcher) and Edge Delivery Services share one domain. Each route family must have
exactly one delivery owner, and both production (Adobe-managed CDN) and local development need the
same routing. Hand-maintained copies drift.

## Decision

- `edge/routes.json` is the only place that maps URL patterns to owners. A generator renders
  `config/cdn.yaml` (origin selectors, cross-owner redirects) and the local nginx edge from it;
  tests fail when the generated files are stale or an example URL resolves to the wrong owner.
- AEM Publish is the default origin; EDS routes are an explicit allowlist, restricted to the
  publish tier.
- The CDN only selects origins and handles cross-owner/legacy redirects. Mapping public URLs to
  JCR paths stays in Dispatcher, content redirects stay with each owner's authors.

## Consequences

- Moving a route is a reviewed one-line change plus generated output, deployed by the config
  pipeline independently of code releases.
- `cdn.yaml` is size-limited (100 KB): large redirect sets belong in the owners (EDS redirects
  sheet, AEM vanity URLs, Dispatcher rewrite maps), not in the contract.
- Local nginx emulates routing and headers, not Fastly caching; cache behaviour is verified via
  headers locally and on stage behind the real CDN.

## Alternatives considered

- **EDS as the front door with a BYO CDN worker**: adds a runtime the team must operate.
- **Dispatcher proxying to EDS**: Dispatcher is not meant to proxy third-party origins and would put
  EDS behind AEM's availability.
