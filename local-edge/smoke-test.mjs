#!/usr/bin/env node
/*
 * Smoke test of the local hybrid domain (http://localhost:8000 by default).
 * Verifies, against the running stack, what the route contract and the caching rules promise:
 *   1. every example URL in edge/routes.json is served by its contracted owner
 *   2. every redirect example lands on its canonical URL
 *   3. shared responses are cacheable, user-specific responses are private, no-store
 *   4. user A, user B and an anonymous visitor never see each other's session
 * Usage: node local-edge/smoke-test.mjs   (EDGE_URL=http://localhost:8000)
 */
import { readFile } from 'node:fs/promises';

const EDGE = process.env.EDGE_URL || 'http://localhost:8000';
// Sling only redirects browsers to the login page; other clients get a 401 challenge
const BROWSER = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const contract = JSON.parse(await readFile(new URL('../edge/routes.json', import.meta.url), 'utf8'));

let failures = 0;
const check = (ok, label, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
};

const get = (path, cookie) => fetch(`${EDGE}${path}`, {
  redirect: 'manual',
  headers: { 'user-agent': BROWSER, ...(cookie ? { cookie } : {}) },
});

async function signIn(user) {
  const resp = await fetch(`${EDGE}/system/sling/login/j_security_check`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'user-agent': BROWSER, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      j_username: user, j_password: user, j_validate: 'true', _charset_: 'UTF-8',
    }),
  });
  const token = resp.headers.getSetCookie().find((c) => c.startsWith('login-token='));
  return token ? token.split(';')[0] : null;
}

console.log(`\n# Route ownership (${EDGE})`);
await Promise.all(Object.entries(contract.examples).map(async ([path, owner]) => {
  const resp = await get(path);
  check(resp.headers.get('x-edge-origin') === owner, `${path} -> ${owner}`, `got ${resp.headers.get('x-edge-origin')}, ${resp.status}`);
}));

console.log('\n# Redirects');
await Promise.all(Object.entries(contract.redirectExamples).map(async ([path, target]) => {
  const resp = await get(path);
  const location = resp.headers.get('location') || '';
  check(resp.status === 301 && new URL(location, EDGE).pathname === target, `${path} -> ${target}`, `${resp.status} ${location}`);
}));

console.log('\n# Cache scope');
const shared = ['/', '/magazine/western-australia', '/adventures/bali-surf-camp.html', '/graphql/execute.json/wknd-shared/adventures-all;limit=6'];
const personal = ['/account.html', '/account.session.json', '/account/members-only.html'];
await Promise.all(shared.map(async (path) => {
  const cc = (await get(path)).headers.get('cache-control') || '';
  check(!/private|no-store/.test(cc), `${path} is shareable`, cc || 'no cache-control');
}));
await Promise.all(personal.map(async (path) => {
  const cc = (await get(path)).headers.get('cache-control') || '';
  check(/private/.test(cc) && /no-store/.test(cc), `${path} is private, no-store`, cc || 'no cache-control');
}));

console.log('\n# User A / user B / anonymous');
const session = async (cookie) => (await get('/account.session.json', cookie)).json();
const userA = await signIn('asmith');
const userB = await signIn('bwilson');
check(Boolean(userA && userB), 'demo users can sign in (asmith, bwilson)');
const [a, b, anon] = await Promise.all([session(userA), session(userB), session()]);
check(a.authenticated && a.givenName === 'Alison', 'user A sees only user A', JSON.stringify(a));
check(b.authenticated && b.givenName === 'Ben', 'user B sees only user B', JSON.stringify(b));
check(anon.authenticated === false && Object.keys(anon).length === 1, 'anonymous sees the neutral state', JSON.stringify(anon));
check((await get('/account/members-only.html', userA)).status === 200, 'members area renders for a member');
check((await get('/account/members-only.html')).status === 302, 'members area redirects anonymous visitors to sign in');

console.log(`\n${failures ? `${failures} check(s) failed` : 'All checks passed'}`);
process.exitCode = failures ? 1 : 0;
