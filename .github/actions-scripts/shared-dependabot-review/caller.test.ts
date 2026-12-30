/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, it } from 'vite-plus/test';

const readWorkflow = (name: string) =>
  readFile(resolve(process.cwd(), '.github/workflows', name), 'utf8');

const approvedCaller = `name: Dependabot review caller

on:
  workflow_run:
    workflows: [CI]
    types: [completed]

permissions:
  actions: read
  contents: read
  pull-requests: read

jobs:
  review:
    uses: andrewpucci/dependency-update-advisor/.github/workflows/dependabot-review.yml@<full-sha>
    with:
      ci_workflow: .github/workflows/ci.yml
      job_timeout_minutes: 30
    secrets:
      llm_api_key: \${{ secrets.llm_api_key }}
      review_app_client_id: \${{ secrets.review_app_client_id }}
      review_app_private_key: \${{ secrets.review_app_private_key }}
`;

it('calls the shared reviewer only in the approved shape, pinned to a full commit SHA', async () => {
  const caller = await readWorkflow('dependabot-review-caller.yml');

  // This job receives credentials, so any addition needs review: compare the whole file.
  // The pin itself stays out of the test so that a re-pin does not have to change it.
  expect(caller).toMatch(/@[a-f0-9]{40}$/m);
  expect(caller.replace(/@[a-f0-9]{40}$/m, '@<full-sha>')).toBe(approvedCaller);
});

it('listens for a CI workflow that still has the name the caller expects', async () => {
  expect(await readWorkflow('ci.yml')).toMatch(/^name: CI$/m);
});
