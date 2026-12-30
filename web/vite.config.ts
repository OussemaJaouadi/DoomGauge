import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

const isVercel = Boolean((globalThis as { process?: { env?: { VERCEL?: string } } }).process?.env?.VERCEL);

export default defineConfig({
  plugins: [
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        autoSubfolderIndex: true,
        failOnError: true,
      },
    }),
    nitro({
      preset: isVercel ? 'vercel' : undefined,
    }),
    viteReact(),
  ],
});
