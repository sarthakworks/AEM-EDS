# Caching and personalisation

The rule from the deck: **cache every response by its scope**. Shared HTML stays cacheable at the
CDN (and at Dispatcher on AEM routes); user-specific data comes from an API that answers
`private, no-store`; on failure the page shows a neutral fallback, never another user's data.

## Cache matrix

| Response | Owner | Scope | Headers / mechanism | How it refreshes |
|---|---|---|---|---|
| EDS pages, `/nav`, `/footer`, code, media | EDS | Shared | Set by aem.live | Publish in da.live; **push invalidation** (managed CDN) purges by URL and cache key |
| `/adventures*.html` | AEM | Shared | `max-age=300, stale-while-revalidate=3600` (`wknd.vhost`) | Activation invalidates Dispatcher (`.stat`); CDN follows the TTL |
| Persisted queries `/graphql/execute.json/wknd-shared/*` | AEM | Shared, keyed by path + parameters | `public, max-age=60, s-maxage=7200` (query settings); Dispatcher caches them (`CACHE_GRAPHQL_PERSISTED_QUERIES`) | TTL; requested **without cookies** (`credentials: 'omit'`) |
| `/etc.clientlibs/*` | AEM | Shared, immutable | Versioned URLs, 30 days | New hash per release |
| `/account.html`, `/account/*` (CUG) | AEM | **Private** | `private, no-store` (`wknd.vhost`), Dispatcher cache rule `deny`, `/allowAuthorized "0"` | Never stored |
| `/account.session.json` | AEM | **Private** | `private, no-store` and `Dispatcher: no-cache` (servlet), filter allows `GET` only | Never stored |

## The private region

```mermaid
sequenceDiagram
  participant B as Browser
  participant CDN as CDN (shared cache)
  participant EDS as EDS
  participant P as AEM Publish
  B->>CDN: GET /  (same HTML for everyone)
  CDN->>EDS: (cache miss only)
  CDN-->>B: page with guest variant visible
  B->>CDN: GET /account.session.json (cookie, no-store)
  CDN->>P: always forwarded (private, no-store)
  P-->>B: {"authenticated":true,"givenName":"Alison",...}
  Note over B: header shows "Hi, Alison"; members sections replace guest sections
```

- **Session API**: `AccountSessionServlet` (`AEM/core`) is bound to the `wknd/components/account-page`
  resource type, `session` selector, `json` extension, `GET` only. It exposes only what a greeting
  needs: no user id, e-mail or group list.
- **EDS**: [`eds/scripts/session.js`](../eds/scripts/session.js)
  requests it at most once per page view and resolves to `{authenticated:false}` on any failure.
  The header personalises the account link; sections with Section Metadata `audience: guests` /
  `audience: members` switch in the browser, and `{givenName}` placeholders are filled in.
- **AEM**: the same EDS header, embedded on AEM pages, uses the same API, so the greeting is
  consistent across owners.
- Audience sections are for **non-sensitive** variations: their HTML is public. Protected content
  belongs in the AEM members area (closed user group `wkndmembers`).

## Launch test: user A, user B, anonymous

`local-edge/dev.sh smoke` signs in as two demo members and checks that each sees only their own
session, that an anonymous request gets the neutral state, and that every user-specific response is
`private, no-store`. Repeat it on stage behind the real CDN before go-live.

| Demo user | Password | Purpose |
|---|---|---|
| `asmith` (Alison Smith) | `asmith` | User A (upstream WKND sample user) |
| `bwilson` (Ben Wilson) | `bwilson` | User B |

Both are in `AEM/ui.content.sample` only: never install sample content on production. On
`localhost` the sign-in form is prefilled with user A (`sign-in-form.js`, UI layer only); other
hosts never get prefilled credentials.

## Capacity note

Every page view that renders a private region calls Publish once (uncacheable by design).
If traffic makes that significant, gate the call on a non-HttpOnly "signed in" hint cookie set at
login, or move the session check to an edge function. Do not make the response cacheable.
