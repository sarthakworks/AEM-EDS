# ADR 0005: Public shell, private region

- Status: accepted
- Date: 2026-12-10

## Context

Pages on both owners greet signed-in members, and the members area is personalised. A personalised
response in a shared cache would leak one user's data to another.

## Decision

- Every page and fragment stays shared and cacheable. The only user-specific responses are
  `/account*` on AEM: they are `private, no-store` at Dispatcher (`wknd.vhost`, cache rule `deny`) and
  therefore at the CDN.
- `/account.session.json` (servlet bound to the account page resource type, GET only) returns the
  minimum needed for a greeting. Browsers request it once per page with `cache: 'no-store'`.
- EDS renders the private region in the browser: the header account link and sections marked with
  Section Metadata `audience` (`guests` default, `members` after the session resolves). Failures fall
  back to the guest state.
- The members area is a closed user group with `granite:AuthenticationRequired`; the login page is
  the public `/account.html`.

## Consequences

- Personalisation never changes cache keys of shared responses, and the launch test (user A, user B,
  anonymous) is automated in the smoke test.
- Audience sections expose their HTML publicly: only non-sensitive variations go there.
- Each page view with a private region costs one uncacheable Publish request (see the capacity note
  in caching-and-personalisation.md).
