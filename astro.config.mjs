import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import animeEditor from '@animatorkit/editor/vite';

/**
 * The Anime.js editor, for `pnpm dev` only. Its Vite plugin saves changes to the source files, but
 * it cannot add itself to pages that Astro renders, so this does. Builds never include it.
 * Run with NO_EDITOR=1 to see the page without the panel.
 */
const editor = {
  name: 'anime-editor',
  hooks: {
    'astro:config:setup': ({ command, injectScript, updateConfig }) => {
      if (command !== 'dev' || process.env.NO_EDITOR) return;
      injectScript('page', `import '@animatorkit/editor';`);
      updateConfig({ vite: { plugins: [animeEditor()] } });
    },
  },
};

export default defineConfig({
  site: 'https://insightandevidence.com',
  // Two pages of the old website are now sections of Solutions.
  redirects: { '/who-we-serve': '/solutions#who', '/partner': '/solutions#partner' },
  integrations: [sitemap(), editor],
  devToolbar: { enabled: false },
});
