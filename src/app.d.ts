// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  // Secrets set via `wrangler secret put` / the Cloudflare dashboard, not
  // wrangler.jsonc `vars` -- so they never end up committed to the repo.
  // Declared here to extend the generated worker-configuration.d.ts Env,
  // which types `env` from `cloudflare:workers`.
  namespace Cloudflare {
    interface Env {
      TURNSTILE_SECRET: string;
      RESEND_API_KEY: string;
      CONTACT_TO_EMAIL: string;
      CONTACT_FROM_EMAIL: string;
    }
  }

  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface PageState {}
  }
}

export {};
