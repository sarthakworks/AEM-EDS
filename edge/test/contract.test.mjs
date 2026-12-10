import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  loadContract, renderAll, resolveOrigin, resolveRedirect, REPO_DIR,
} from '../lib/contract.mjs';

const contract = await loadContract();

test('every example URL resolves to its contracted delivery owner', () => {
  Object.entries(contract.examples).forEach(([url, expected]) => {
    assert.equal(resolveOrigin(contract, url).origin, expected, url);
  });
});

test('every redirect example lands on its canonical URL', () => {
  Object.entries(contract.redirectExamples).forEach(([url, expected]) => {
    assert.equal(resolveRedirect(contract, url), expected, url);
  });
});

test('redirect targets are served, not redirected again', () => {
  Object.values(contract.redirectExamples).forEach((target) => {
    assert.equal(resolveRedirect(contract, target), null, target);
  });
});

test('generated edge files are in sync with routes.json', async () => {
  const outputs = await renderAll(contract);
  await Promise.all(Object.entries(outputs).map(async ([file, expected]) => {
    const actual = await readFile(file, 'utf8').catch(() => '');
    assert.equal(actual, expected, `${path.relative(REPO_DIR, file)} is stale; run "npm run generate" in ./edge`);
  }));
});
