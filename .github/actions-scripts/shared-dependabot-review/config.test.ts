/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, it } from 'vite-plus/test';

it('selects the approved model and limits with source excerpts off and shared defaults for the rest', async () => {
  const text = await readFile(resolve(process.cwd(), '.github/dependabot-review.json'), 'utf8');

  // An added `policy` section or another limit would override the shared defaults, so compare it all.
  expect(JSON.parse(text)).toEqual({
    version: 2,
    analysis: { provider: 'mistral', model: 'mistral-large-latest' },
    context: { sourceRoots: ['src'], sendSourceExcerptsToModel: false },
    limits: {
      coverage: { packetChanges: 256, workflows: 8 },
      githubRequests: { upstream: 768, snapshot: 60, session: 60 },
      evidence: { deadlineMs: 300_000 },
      analysis: { maxConcurrentCalls: 4 },
    },
  });
});
