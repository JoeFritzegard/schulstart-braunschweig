import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: process.env.SITE_URL || undefined,
  base: '/schulstart-braunschweig/',
  trailingSlash: 'always',
});
