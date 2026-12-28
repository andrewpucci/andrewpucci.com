import { spawn } from 'node:child_process';
import { expect, test } from '@playwright/test';

const PREVIEW_URL = 'http://localhost:4175';

// The rest of the suite runs on Wrangler, so nothing else notices when the
// plain Node preview can't load a page that reads Worker bindings.
test('vp preview serves the contact page', async ({ request, browserName }) => {
  test.skip(browserName !== 'chromium', 'Server behavior; one browser is enough.');
  const server = spawn('npx', ['vp', 'preview', '--port', '4175', '--strictPort'], {
    detached: true,
    stdio: 'ignore',
  });
  try {
    await expect
      .poll(
        () =>
          request
            .get(`${PREVIEW_URL}/contact/`)
            .then((response) => response.status())
            .catch(() => 'not listening'),
        { timeout: 20_000 }
      )
      .toBe(200);
  } finally {
    // npx starts vp as a child, so stop the whole process group.
    if (server.pid) process.kill(-server.pid);
  }
});
