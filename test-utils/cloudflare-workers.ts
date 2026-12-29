// Stands in for the Workers runtime's `cloudflare:workers` module, which does
// not exist under Vitest. Tests fill `env` with the bindings they need.
export const env: Record<string, unknown> = {};
