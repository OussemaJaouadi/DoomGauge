// Smoke test: both screens render their first frame without throwing. Effects do not run here,
// so this covers markup, formatting and the loading state, not data loading.

import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { App } from './App';
import { PopupApp } from './PopupApp';
import { copy } from './copy';

test('popup renders the header, loading notice and review link', () => {
  const html = renderToStaticMarkup(<PopupApp />);
  expect(html).toContain(copy.today);
  expect(html).toContain(copy.loading);
  expect(html).toContain(copy.openApp);
  expect(html).not.toContain('NaN');
  expect(html).not.toContain('undefined');
});

test('app renders the sidebar, range controls and loading skeleton', () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain(copy.app.title);
  expect(html).toContain(copy.app.nav.runs);
  expect(html).toContain(copy.ranges['90d']);
  expect(html).toContain(copy.app.accountSubtitle);
  expect(html).toContain(copy.app.sidebarToggle);
  expect(html).toContain(copy.loading);
  expect(html).not.toContain('NaN');
  expect(html).not.toContain('undefined');
});
