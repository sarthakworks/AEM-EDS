/*
 * Private region support: the visitor's session as reported by AEM Publish.
 *
 * Pages, fragments and blocks stay shared and cacheable for everyone; only this call is
 * user-specific. /account.session.json answers "Cache-Control: private, no-store" and the
 * request bypasses the browser cache. Any failure (preview hosts without AEM behind them,
 * network errors, unexpected payloads) resolves to the neutral, signed-out state.
 */

const SESSION_URL = '/account.session.json';
const SIGNED_OUT = Object.freeze({ authenticated: false });

let session;

/**
 * @returns {Promise<{authenticated: boolean, givenName?: string, displayName?: string,
 *   member?: boolean}>} the current session, requested at most once per page view
 */
export default function getSession() {
  if (!session) {
    session = fetch(SESSION_URL, {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    })
      .then((resp) => (resp.ok ? resp.json() : SIGNED_OUT))
      .then((data) => (data && data.authenticated === true ? data : SIGNED_OUT))
      .catch(() => SIGNED_OUT);
  }
  return session;
}
