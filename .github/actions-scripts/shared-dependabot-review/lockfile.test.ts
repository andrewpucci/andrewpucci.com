/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, it } from 'vite-plus/test';

interface LockEntry {
  resolved?: string;
  integrity?: string;
}

// npm accepts entries without these fields, but then installs have no recorded hash to check
// against, and the shared reviewer reports its evidence as incomplete.
it('records a registry URL and SHA-512 hash for every locked package', async () => {
  const text = await readFile(resolve(process.cwd(), 'package-lock.json'), 'utf8');
  const { packages } = JSON.parse(text) as { packages: Record<string, LockEntry> };
  const installed = Object.entries(packages).filter(([path]) => path !== '');

  expect(installed).not.toHaveLength(0);
  const incomplete = installed
    .filter(
      ([, { resolved, integrity }]) =>
        !resolved?.startsWith('https://registry.npmjs.org/') || !integrity?.startsWith('sha512-')
    )
    .map(([path]) => path);
  expect(incomplete).toEqual([]);
});
