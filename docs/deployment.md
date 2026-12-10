# Deployment

Target: AEM as a Cloud Service with the Adobe-managed CDN in front of Publish, and an EDS site
proxied for the content-led routes. Nothing in this repository pushes or deploys by itself; every
step below is started by a person. Steps outside the repository are marked **(manual)**.

## 1. EDS site (`eds/`, published as `sarthakworks/wknd-eds`)

AEM Code Sync serves the **root** of a GitHub repository, so it must never be installed on this
repository (it would publish `AEM/` and every other folder). EDS is delivered from a mirror that
contains only `eds/` ([ADR 0007](adr/0007-single-repository.md)).

1. **(manual)** Create the empty GitHub repository `sarthakworks/wknd-eds` and install the
   [AEM Code Sync](https://github.com/apps/aem-code-sync) app on it. Hosts follow the repository
   name: `main--wknd-eds--sarthakworks.aem.page` / `.aem.live`.
2. **(manual)** Publish the EDS code by pushing the `eds/` subtree as the mirror's `main`:
   ```bash
   git subtree split --prefix=eds -b eds-deploy
   git push https://github.com/sarthakworks/wknd-eds.git eds-deploy:main
   ```
   Automate it later with a workflow on `main` (`paths: eds/**`) once the team agrees to publish.
3. **(manual)** Create the site in Experience Workspace (https://da.live) for
   `sarthakworks/wknd-eds` and set the content source in the configuration service
   (tools.aem.live). `fstab.yaml` is retired.
4. Seed content (`aem content` needs a clone first, and `clone` refuses an existing `content/`
   folder; `dev.sh eds` runs the AEM CLI against `eds/`):
   ```bash
   mv eds/content eds/content.seed
   local-edge/dev.sh eds content clone --all          # browser sign-in, site from the shadow origin
   cp -R eds/content.seed/. eds/content/ && rm -rf eds/content.seed
   local-edge/dev.sh eds content add index.html nav.html footer.html magazine.html about-us.html faqs.html
   local-edge/dev.sh eds content commit -m "Seed WKND content"
   local-edge/dev.sh eds content push
   ```
   Then preview and publish the pages (Sidekick or the admin API). Images are ingested on preview.
5. **(manual)** Configuration service:
   - CDN, for push invalidation through the Adobe-managed CDN:
     ```bash
     curl -X POST https://admin.hlx.page/config/sarthakworks/sites/wknd-eds/cdn.json \
       -H 'content-type: application/json' -H "x-auth-token: $TOKEN" \
       --data '{"prod":{"host":"www.example.com","type":"managed"}}'
     ```
   - Headers: allow the AEM Author origin (and `https://*--wknd-eds--sarthakworks.preview.da.live`
     for layout view) on `/nav.plain.html`, `/footer.plain.html`, `/scripts/**`, `/styles/**`,
     `/blocks/**`, `/icons/**`, `/fonts/**` with `access-control-allow-origin`, so the global shell
     renders inside the AEM editor.
   - Sitemap: generate `/sitemap-eds.xml` for the EDS routes and an EDS-owned `/sitemap.xml` index
     that also lists the AEM sitemap; robots for the production host.
6. **(manual)** Block library: add the `adventures` row to the library `blocks` sheet
   (path `https://content.da.live/sarthakworks/wknd-eds/docs/library/blocks/adventures`).

## 2. AEM (`AEM/`, `config/`)

1. **(manual)** Push this repository to the Cloud Manager Git repository (or a linked private
   GitHub repository).
2. Full-stack pipeline: builds the root `pom.xml`, which aggregates `AEM/` (the `all` package and the
   Dispatcher configuration). `.cloudmanager/java-version` selects Java 21.
3. **Config pipeline** with the code location `config/` (`cdn.yaml`): origin selectors to
   `main--wknd-eds--sarthakworks.aem.live`, cross-owner redirects, traffic filters.
   Regenerate it from `edge/routes.json` first; CI runs `cd edge && npm ci && npm test`.
4. **(manual)** Environment variables in Cloud Manager:
   - `EDS_PREVIEW_ORIGIN` (author): where the editor loads the EDS shell, default
     `https://main--wknd-eds--sarthakworks.aem.page`.
   - `EDS_ORIGIN` (publish): keep empty, EDS is on the same domain behind the CDN.
   - Externalizer domains (`AEM_CDN_DOMAIN_PUBLISH`): the production host, so canonical and
     `og:url` values are absolute production URLs.
5. **(manual)** Domain: install the custom domain and certificate on the Publish service, point
   DNS at the Adobe-managed CDN.

## 3. Go-live checks

- `curl -sI https://www.example.com/ | grep x-edge-origin` → `eds`;
  `.../adventures.html` → `aem-publish`.
- Publish a change in da.live and confirm it is visible on the production host within seconds
  (push invalidation). Activate an adventure page and confirm Dispatcher invalidation.
- User A, user B, anonymous: run `EDGE_URL=https://stage.example.com node local-edge/smoke-test.mjs`
  against stage with dedicated test users (the sample users must not exist on production).
- Preview hosts (`*.aem.page`, `*.aem.live`) stay non-indexable; production `robots.txt` and the
  sitemap index list both owners.

## Not covered here

Production authentication (SAML/OIDC instead of local users), the AEM sitemap generator
configuration, language variants beyond `us/en`, and Edge Functions are out of scope for this
template. Each needs its own route contract entry before release.
