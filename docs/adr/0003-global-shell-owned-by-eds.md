# ADR 0003: The global header and footer are owned by EDS and embedded into AEM pages

- Status: accepted
- Date: 2026-12-10

## Context

Visitors move between EDS and AEM routes on one domain; navigation must be identical and authored
once. AEM pages used header/footer experience fragments, EDS uses the `/nav` and `/footer` fragments.

## Decision

- `/nav` and `/footer` (da.live) are the single source. AEM templates render them with
  `wknd/components/eds-embed`, which outputs Adobe's `<aem-embed>` web component
  ([aem.live/docs/aem-embed](https://www.aem.live/docs/aem-embed)) from the EDS code bus.
- The embed renders into a shadow root (no CSS leaks either way), uses the same `header`/`footer`
  block code as EDS pages (the blocks accept content handed over by the embed), reserves the header
  height to avoid layout shift and keeps a light-DOM fallback link if it cannot load.
- `scripts.js` does not decorate the host page when imported by the embed (`suppressLoadPage`).
- The EDS origin is an OSGi setting per run mode (`EdgeDeliveryOriginImpl`): empty on Publish
  (same domain), the `aem.page` preview on Author so authors see the real navigation.

## Consequences

- One navigation, one release path (push to EDS `main`), no AEM deployment for nav changes.
- AEM pages depend on EDS availability for the shell at runtime; the fallback keeps them usable.
- Navigation links are rendered client-side on both owners (as on any EDS site).

## Alternatives considered

- **Duplicate header/footer per stack with shared tokens**: two sources of truth that drift.
- **ESI on the AEM as a Cloud Service CDN**: server-side composition, but the nav still needs EDS
  block JavaScript to decorate, and ESI adds cache-control complexity. Revisit if SEO requires
  navigation links in the AEM HTML.
