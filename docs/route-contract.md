# Route contract

[`edge/routes.json`](../edge/routes.json) decides which delivery owner serves every public URL of
the shared domain. Nothing else may make that decision.

| Generated file | Used by |
|---|---|
| `config/cdn.yaml` | Adobe-managed CDN, deployed by the Cloud Manager **config pipeline**: origin selectors, redirects, `x-edge-origin` debug header, plus the traffic filters from `edge/cdn.base.yaml` |
| `local-edge/nginx/routes.maps.conf`, `routes.locations.conf` | Local edge (nginx) that plays the CDN on `http://localhost:8000` |

```bash
cd edge
npm install
npm run generate   # after every change to routes.json or cdn.base.yaml
npm test           # examples resolve to their owner, redirects are canonical, generated files are in sync
```

Never edit the generated files. Traffic filter and WAF rules go in `edge/cdn.base.yaml`.

## Semantics

- Patterns are PCRE against the URL path (no query string). **First match wins**, in file order.
- `defaultOrigin` is `aem-publish`: AEM Publish is the environment's own origin, so routes owned by
  it need no origin selector. EDS routes are an **allowlist**; an unknown path never reaches EDS.
- Every EDS route is restricted to the `publish` tier: author traffic is never re-routed.
- `examples` and `redirectExamples` are executable documentation: the unit tests and the
  [smoke test](../local-edge/smoke-test.mjs) assert them.
- Each response carries `x-edge-origin` (production and local) and `x-edge-route` (local) so
  "who served this URL?" is answerable from the browser.

## Splitting responsibilities

| Concern | Lives in | Why |
|---|---|---|
| Which origin serves a path | `edge/routes.json` → CDN | One decision point, before any cache |
| Cross-owner and legacy redirects (`/us/en/*`) | `edge/routes.json` → CDN | They move traffic between owners |
| Public URL → AEM content path (`/adventures/x.html` → `/content/wknd/us/en/adventures/x.html`) | Dispatcher `AEM/dispatcher/src/conf.d/rewrites/rewrite.rules` | AEM-internal detail; the CDN stays unaware of JCR paths |
| AEM content path → public URL in links | `resource.resolver.mapping` (`AEM/ui.config/.../config.publish`) | Outbound counterpart of the rewrite |
| Content redirects inside one owner | That owner: EDS redirects sheet, AEM vanity URLs / `sling:redirect` | Authors own them, no deployment needed |

## Moving a route between owners

Example: moving `/faqs` from EDS back to AEM.

1. Create and publish the target page on the new owner. For AEM, extend the Dispatcher rewrite and
   the outbound resolver mapping for the new path.
2. Change the route's `origin` in `routes.json` (or delete the EDS route: AEM is the default),
   update `examples`, add `redirectExamples` if the URL shape changes, then `npm run generate && npm test`.
3. Run `local-edge/dev.sh smoke` against the local stack.
4. Coordinate the SEO surface: canonical tags on the new owner, the sitemaps (the EDS-owned
   `/sitemap.xml` must index both owners' sitemaps, see deployment.md), internal links in `/nav`
   and `/footer`.
5. Deploy in this order: new owner content, then the config pipeline (`cdn.yaml`), then unpublish
   the old page so it cannot be reached through its preview host.
