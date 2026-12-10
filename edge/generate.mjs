#!/usr/bin/env node
/* Writes config/cdn.yaml and the local-edge nginx route files from edge/routes.json. */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { loadContract, renderAll, REPO_DIR } from './lib/contract.mjs';

const outputs = await renderAll(await loadContract());
await Promise.all(Object.entries(outputs).map(async ([file, content]) => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
  console.log(`wrote ${path.relative(REPO_DIR, file)}`);
}));
