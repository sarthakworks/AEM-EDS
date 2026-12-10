# ADR 0007: One repository for both delivery owners

- Status: accepted (supersedes the initial sibling-repository layout)
- Date: 2026-12-10

## Context

Each platform expects code at a repository root: Cloud Manager builds the root `pom.xml`, and AEM
Code Sync serves the whole repository at the root of the EDS code bus. The team still wants one
repository, so route moves, the navigation contract and the docs change in one review.

## Decision

- One repository, `AEM-EDS`, with `AEM/` (AEM project), `eds/` (EDS project) and the cross-cutting
  parts at the root: `edge/` (route contract), `config/` (generated CDN rules), `local-edge/`,
  `docs/`.
- Cloud Manager builds a root aggregator `pom.xml` whose only module is `AEM/`; the config pipeline
  points at `config/`.
- AEM Code Sync is **never** installed on this repository. EDS code is published by pushing the
  `eds/` subtree to the EDS-only mirror `sarthakworks/wknd-eds` (`git subtree split --prefix=eds`),
  which defines the site name and hosts (`main--wknd-eds--sarthakworks.aem.live`).

## Consequences

- Atomic changes and one history across both owners and the routing between them.
- EDS releases need the mirror step (manual or a workflow), and branch previews exist only for
  branches pushed to the mirror.
- The AEM CLI (`aem up`, `aem content`) only runs at a git repository root. `local-edge/dev.sh eds`
  runs it from a disposable shadow folder outside the project (symlinks to `eds/` plus a throwaway
  git repository that names the EDS site and cannot push). Live reload does not work through the
  symlinks, so developers refresh the browser.
- Upstream updates (aem-guides-wknd, aem-boilerplate) are compared folder by folder against the
  baselines recorded in the root README; there is no shared git history with upstream.
