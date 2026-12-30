import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

// Build-time data mode. "fixtures" builds only the two pages against generated data
// and aliases the activity source, so no fixture code can reach the live build.
const fixtures = process.env.WXT_DATA_MODE === 'fixtures';

export default defineConfig({
  srcDir: 'src',
  outDir: fixtures ? '.output-fixtures' : '.output',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifestVersion: 3,
  zip: {
    excludeSources: ['web/**', '.spec/**', '.agents/**', '.output-fixtures/**', '.github/**'],
  },
  alias: {
    '#activity': fixtures ? 'src/ui/activitySource.fixtures.ts' : 'src/ui/activitySource.live.ts',
  },
  filterEntrypoints: fixtures ? ['popup', 'app'] : undefined,
  manifest: ({ browser }) => ({
    name: 'DoomGauge',
    permissions: ['alarms'],
    host_permissions: [
      'https://www.youtube.com/*',
      'https://www.instagram.com/*',
      'https://www.facebook.com/*',
      'https://www.tiktok.com/*',
    ],
    icons: {
      '16': 'icons/icon-16.png',
      '48': 'icons/icon-48.png',
      '128': 'icons/icon-128.png',
    },
    commands: {
      'open-app': {
        suggested_key: { default: 'Alt+Shift+D' },
        description: 'Open DoomGauge',
      },
    },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'doomgauge@oussemajaouadi.dev',
              strict_min_version: '121.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {}),
  }),
});
