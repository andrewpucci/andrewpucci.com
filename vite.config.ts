/// <reference types="vite-plus" />
import { registerHooks } from 'node:module';
import { defineConfig, lazyPlugins, type PluginOption } from 'vite-plus';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { mdsvex } from 'mdsvex';
import { terrazzo } from './vite-plugin-terrazzo';
import { testConfig } from './vite-test.config.ts';

// The Cloudflare adapter adds Vite plugins that start a local bindings proxy and
// pre-bundle SSR dependencies. The proxy keeps Vitest from exiting, and the
// pre-bundling crashes `tz build`, which loads this file through vite-node.
// Neither needs the adapter, so leave it out for both.
const useAdapter = !process.env.VITEST && process.env.TERRAZZO_BUILD_ACTIVE !== '1';

// `vp preview` runs the built server in Node, which can't load the Worker
// runtime's `cloudflare:workers` module. Back it with `process.env` there.
function previewWorkerEnv(): PluginOption {
  return {
    name: 'preview-worker-env',
    configurePreviewServer() {
      registerHooks({
        resolve: (specifier, context, nextResolve) =>
          specifier === 'cloudflare:workers'
            ? { url: 'data:text/javascript,export const env = process.env', shortCircuit: true }
            : nextResolve(specifier, context),
      });
    },
  };
}

function appPlugins(): PluginOption[] {
  return [
    terrazzo() as PluginOption,
    enhancedImages() as PluginOption,
    previewWorkerEnv(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in Svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },
      preprocess: [mdsvex({ extensions: ['.svx', '.md'] })],
      extensions: ['.svelte', '.svx', '.md'],
      adapter: useAdapter ? adapter() : undefined,
      // Inline only tiny component styles without putting shared or route CSS
      // in every HTML response.
      inlineStyleThreshold: 1_000,
      // Puts the CSS first in the preload order for Worker-rendered pages. As
      // <link> elements, the script preloads come ahead of the stylesheets and
      // delay /contact/'s first paint.
      output: { linkHeaderPreload: true },
      // 'auto' resolves to hash-based CSP for prerendered pages (everything
      // today) and nonce-based CSP for any route rendered per-request in the
      // future (the contact form action). Nonces alone can't work here: kit
      // throws if csp.mode is 'nonce' while prerendering, since a nonce baked
      // into a static file forever isn't a nonce. See ADR-0003's amendment.
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['none'],
          // challenges.cloudflare.com: the contact form's Turnstile widget
          // (ADR-0005). The one deliberate, documented CSP exception ADR-0003
          // calls for when adding a third-party script.
          'script-src': ['self', 'https://challenges.cloudflare.com'],
          // 'unsafe-inline' here (not on script-src) is a deliberate, narrower
          // exception: Svelte compiles directives like style:transform into
          // runtime element.style mutations (the Carousel's slide position,
          // for one), and those values change per-interaction so they can't be
          // pre-computed as a hash or covered by a nonce the way a fixed
          // inline <script> can. Style injection's blast radius (defacement,
          // narrow data exfiltration via selectors) is a different risk class
          // than script injection, which is why script-src stays hash/nonce-only
          // with no exception. See ADR-0003's amendment.
          'style-src': ['self', 'unsafe-inline'],
          'img-src': ['self', 'data:'],
          'font-src': ['self'],
          'connect-src': ['self'],
          'media-src': ['none'],
          'object-src': ['none'],
          'frame-src': ['https://challenges.cloudflare.com'],
          'worker-src': ['none'],
          'frame-ancestors': ['none'],
          'form-action': ['self'],
          'base-uri': ['self'],
          'manifest-src': ['none'],
          'block-all-mixed-content': true,
        },
      },
    }) as PluginOption,
  ];
}

export default defineConfig({
  server: {
    port: 8080,
  },
  preview: {
    port: 4173,
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              // Otherwise each page preloads around ten files under 1 KB, and
              // the extra requests push back LCP. Kit locates its runtime by
              // chunk, so its own modules have to stay out of these groups.
              groups: [
                { name: 'svelte', test: /node_modules[\\/](?:svelte|esm-env|clsx)[\\/]/ },
                {
                  name: 'shared',
                  minShareCount: 3,
                  test: (id) => !/@sveltejs[\\/]kit|\.svelte-kit/.test(id),
                },
              ],
            },
          },
        },
      },
    },
    ssr: {
      optimizeDeps: {
        // The Cloudflare adapter turns on SSR pre-bundling in dev. A second,
        // pre-bundled copy of Kit makes `fail()` results unrecognizable to the
        // runtime, so every failed form submission becomes a 500 in `vp dev`.
        // SvelteKit excludes itself for the client environment only.
        exclude: ['@sveltejs/kit'],
        // Found mid-request otherwise, which makes the first page load on a
        // cold cache fail while Vite reloads.
        include: ['@tabler/icons-svelte-runes', 'bits-ui', 'marked'],
      },
    },
  },
  build: {
    // Keep the production bundle aligned with Vite's modern Baseline target.
    // Accessibility support is validated separately with keyboard and AT checks.
    target: 'baseline-widely-available',
  },
  fmt: {
    singleQuote: true,
    trailingComma: 'es5',
    semi: true,
    printWidth: 100,
    sortPackageJson: false,
    ignorePatterns: ['node_modules/', 'dist/', 'coverage/', 'playwright-report/', 'test-results/'],
  },
  lint: {
    plugins: [],
    categories: {
      correctness: 'off',
    },
    env: {
      builtin: true,
    },
    ignorePatterns: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.cache/**',
      '**/.temp/**',
      '**/.vscode/**',
      '**/.idea/**',
      '**/*.min.js',
      '**/bundle.js',
    ],
    overrides: [
      {
        files: ['**/*.{js,mjs,cjs}'],
        rules: {
          'constructor-super': 'error',
          'for-direction': 'error',
          'no-async-promise-executor': 'error',
          'no-case-declarations': 'error',
          'no-class-assign': 'error',
          'no-compare-neg-zero': 'error',
          'no-cond-assign': 'error',
          'no-const-assign': 'error',
          'no-constant-binary-expression': 'error',
          'no-constant-condition': 'error',
          'no-control-regex': 'error',
          'no-debugger': 'warn',
          'no-delete-var': 'error',
          'no-dupe-class-members': 'error',
          'no-dupe-else-if': 'error',
          'no-dupe-keys': 'error',
          'no-duplicate-case': 'error',
          'no-empty': 'error',
          'no-empty-character-class': 'error',
          'no-empty-pattern': 'error',
          'no-empty-static-block': 'error',
          'no-ex-assign': 'error',
          'no-extra-boolean-cast': 'error',
          'no-fallthrough': 'error',
          'no-func-assign': 'error',
          'no-global-assign': 'error',
          'no-import-assign': 'error',
          'no-invalid-regexp': 'error',
          'no-irregular-whitespace': 'error',
          'no-loss-of-precision': 'error',
          'no-misleading-character-class': 'error',
          'no-new-native-nonconstructor': 'error',
          'no-nonoctal-decimal-escape': 'error',
          'no-obj-calls': 'error',
          'no-prototype-builtins': 'error',
          'no-redeclare': 'error',
          'no-regex-spaces': 'error',
          'no-self-assign': 'error',
          'no-setter-return': 'error',
          'no-shadow-restricted-names': 'error',
          'no-sparse-arrays': 'error',
          'no-this-before-super': 'error',
          'no-unexpected-multiline': 'error',
          'no-unsafe-finally': 'error',
          'no-unsafe-negation': 'error',
          'no-unsafe-optional-chaining': 'error',
          'no-unused-labels': 'error',
          'no-unused-private-class-members': 'error',
          'no-unused-vars': [
            'warn',
            {
              argsIgnorePattern: '^_',
            },
          ],
          'no-useless-backreference': 'error',
          'no-useless-catch': 'error',
          'no-useless-escape': 'error',
          'no-with': 'error',
          'require-yield': 'error',
          'use-isnan': 'error',
          'valid-typeof': 'error',
          'security/detect-object-injection': 'warn',
          'security/detect-possible-timing-attacks': 'error',
          'security/detect-non-literal-fs-filename': 'warn',
          'security/detect-unsafe-regex': 'error',
          'security/detect-buffer-noassert': 'error',
          'security/detect-child-process': 'error',
          'security/detect-eval-with-expression': 'error',
          'security/detect-no-csrf-before-method-override': 'error',
          'security/detect-non-literal-regexp': 'error',
          'security/detect-non-literal-require': 'error',
          'security/detect-pseudoRandomBytes': 'error',
          'no-console': 'off',
          'no-var': 'error',
          'prefer-const': 'error',
          'arrow-body-style': ['error', 'as-needed'],
          'prefer-destructuring': [
            'error',
            {
              array: true,
              object: true,
            },
            {
              enforceForRenamedProperties: false,
            },
          ],
          'import/no-commonjs': 'error',
          'import/no-amd': 'error',
          'import/no-nodejs-modules': 'off',
          'import/first': 'error',
          'import/no-duplicates': 'error',
        },
        jsPlugins: ['eslint-plugin-security'],
        env: {
          es2026: true,
          browser: true,
          jquery: true,
          node: true,
        },
        plugins: ['import'],
      },
      {
        files: [
          '**/*.test.{js,mjs,cjs}',
          '**/tests/**/*.{js,mjs,cjs}',
          '**/__tests__/**/*.{js,mjs,cjs}',
        ],
        rules: {
          'no-unused-expressions': 'off',
        },
        env: {
          jest: true,
          mocha: true,
        },
      },
      {
        files: ['**/*.cjs'],
        rules: {
          'import/no-commonjs': 'off',
          'import/no-amd': 'off',
        },
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
  },
  // enhancedImages() must come before sveltekit() -- it's a Svelte
  // preprocessor plugin that needs to see <enhanced:img> tags first.
  plugins: lazyPlugins(appPlugins),
  test: testConfig,
});
