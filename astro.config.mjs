// @ts-check
import { defineConfig } from 'astro/config';

// Basis-Pfad und Adresse setzt der Workflow anhand des Repo-Namens:
//   Repo "<name>.github.io"  -> https://<name>.github.io/
//   jedes andere Repo        -> https://<name>.github.io/<repo>/
const base = process.env.VAULT_BASE ?? '/';
const site = process.env.VAULT_ORIGIN ?? 'http://localhost:4321';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  i18n: {
    locales: ['de', 'en'],
    defaultLocale: 'de',
    routing: { prefixDefaultLocale: false },
  },
});
