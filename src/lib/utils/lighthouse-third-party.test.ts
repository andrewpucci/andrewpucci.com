import { describe, expect, it } from 'vite-plus/test';
import { findThirdPartyRequests } from './lighthouse-third-party';

const BASE_URL = 'http://localhost:4173';
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
const find = (requests: { url: string; statusCode?: number }[]) =>
  findThirdPartyRequests(requests, BASE_URL, ['challenges.cloudflare.com']);

describe('findThirdPartyRequests', () => {
  it('accepts first-party, inline, and blocked requests', () => {
    expect(
      find([
        { url: `${BASE_URL}/contact/`, statusCode: 200 },
        { url: `blob:${BASE_URL}/02b3be11`, statusCode: 200 },
        { url: 'data:image/png;base64,AAAA', statusCode: 200 },
        { url: TURNSTILE, statusCode: -1 },
      ])
    ).toEqual([]);
  });

  it('reports a blocked host that still answered, including redirects', () => {
    expect(find([{ url: TURNSTILE, statusCode: 302 }])).toEqual([TURNSTILE]);
  });

  it('reports a host that is not blocked even when its request failed', () => {
    const url = 'https://fonts.example.com/font.woff2';
    expect(find([{ url, statusCode: -1 }])).toEqual([url]);
  });

  it('does not treat a lookalike host or another local port as allowed', () => {
    const urls = [
      'https://challenges.cloudflare.com.example.com/api.js',
      'http://localhost:4174/contact/',
    ];
    expect(find(urls.map((url) => ({ url, statusCode: -1 })))).toEqual(urls);
  });
});
