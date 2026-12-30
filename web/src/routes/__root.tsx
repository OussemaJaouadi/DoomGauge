import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';

import appCss from '../styles/app.css?url';

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('doomgauge.web.theme');var t=(s==='dark'||s==='light')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t);if(localStorage.getItem('doomgauge.web.quiet')==='1')document.documentElement.setAttribute('data-quiet','true');}catch(e){}})();`;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'DoomGauge — Local-only reel awareness for Chrome, Firefox, Edge & Safari' },
      {
        name: 'description',
        content:
          'See how short-form video sits in your day without blockers, streaks, or cloud accounts. A local-only browser extension for Chrome, Firefox, Edge, and Safari.',
      },
      { property: 'og:title', content: 'DoomGauge — Local-only reel awareness' },
      {
        property: 'og:description',
        content:
          'Local-only MV3 extension for Chrome, Firefox, Edge, and Safari measuring YouTube Shorts, Instagram Reels, Facebook Reels, and TikTok with alarms-only permission.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'theme-color', content: '#f2f4f7' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/png', href: '/icons/icon-48.png' },
      { rel: 'preload', href: '/fonts/golos-text.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', href: '/fonts/spline-sans-mono.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
    ],
  }),
  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className="overflow-x-clip">
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen overflow-x-clip bg-background text-foreground antialiased">
        <LazyMotion features={domAnimation}>
          <MotionConfig reducedMotion="user">
            <Outlet />
          </MotionConfig>
        </LazyMotion>
        <Scripts />
      </body>
    </html>
  );
}
