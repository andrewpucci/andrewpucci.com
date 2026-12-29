import type { Handle } from '@sveltejs/kit/hooks';
import { applySecurityHeaders } from '#lib/server/security-headers.ts';

export const handle: Handle = async ({ event, resolve }) =>
  applySecurityHeaders(await resolve(event));
