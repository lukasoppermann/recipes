import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import { rehypeChecklist } from './src/lib/rehype-checklist.ts';

// SITE_URL and BASE_PATH are set by the GitHub Pages workflow.
export default defineConfig({
  site: process.env.SITE_URL,
  base: process.env.BASE_PATH || '/',
  markdown: {
    processor: unified({ rehypePlugins: [rehypeChecklist] }),
  },
});
