# ADR 0002: Experience Workspace (da.live) for EDS content

- Status: accepted
- Date: 2026-12-10

## Context

EDS content can come from Experience Workspace (formerly Document Authoring), from AEM Author through
the Universal Editor, or from SharePoint / Google Drive. AEM Author already exists for the AEM routes.

## Decision

Author the EDS routes in Experience Workspace. Seed pages live in `eds/content` in its HTML
format and are pushed with `aem content`.

## Consequences

- Marketing gets document-style authoring and instant publishing for content-led routes, with
  layout view for WYSIWYG edits; block code follows the layout-view rules (authored elements are
  kept, re-decoration is safe).
- Two authoring tools exist on one site. The route contract makes the boundary explicit: if a page is
  on an EDS route it is edited in da.live, otherwise in AEM.
- The flow works end to end without an AEM as a Cloud Service author, so the EDS half can be built
  and tested before the AEM programme is provisioned.

## Alternatives considered

- **Universal Editor on AEM Author (xwalk)**: one authoring tool, but EDS publishing needs an AEM as a
  Cloud Service author, so it cannot be exercised with the local SDK.
- **SharePoint / Google Drive**: fine for Word/Docs-centric teams, weaker for structured blocks.
