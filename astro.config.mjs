import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import { rehypeChecklist } from './src/lib/rehype-checklist.ts';

// SITE_URL is set by the Vercel build (vercel.json); BASE_PATH by scripts/build-classic.sh.
export default defineConfig({
  site: process.env.SITE_URL,
  base: process.env.BASE_PATH || '/',
  markdown: {
    processor: unified({ rehypePlugins: [rehypeChecklist] }),
  },
});
