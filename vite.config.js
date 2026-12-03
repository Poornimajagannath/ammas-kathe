import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const pagesBase = '/ammas-kathe/';
const pagesBuild = process.env.npm_lifecycle_event === 'build' || process.env.npm_lifecycle_event === 'preview';

function copyStoryFiles() {
  const folders = ['img', 'data', 'fonts', 'audio', 'css'];
  return {
    name: 'copy-story-files',
    apply: 'build',
    closeBundle() {
      const dist = resolve('dist');
      for (const folder of folders) {
        const from = resolve(folder);
        if (!existsSync(from)) continue;
        cpSync(from, resolve(dist, folder), { recursive: true });
      }
      const sheet = resolve('contact-sheet.html');
      if (existsSync(sheet)) cpSync(sheet, resolve(dist, 'contact-sheet.html'));
      writeFileSync(resolve(dist, '.nojekyll'), '');
    },
  };
}

export default defineConfig(({ command }) => ({
  base: pagesBuild || command === 'build' ? pagesBase : '/',
  plugins: [copyStoryFiles()],
  server: {
    host: '0.0.0.0',
    port: 4731,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4731,
    strictPort: true,
  },
  appType: 'mpa',
}));
