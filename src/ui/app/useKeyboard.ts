// Keyboard navigation for the Weight Canvas App: 1-4 views, [ ] days, t today, ← → sittings, q quiet, ? help.

import { useEffect } from 'react';

import { PAGES, type Page } from './router';

interface KeyboardHandlers {
  onStepDay: (delta: -1 | 1) => void;
  onStepSitting: (delta: -1 | 1) => void;
  onToday: () => void;
  onPage: (page: Page) => void;
  onToggleQuiet: () => void;
  onToggleHelp: () => void;
  onEscape: () => void;
}

export function useAppKeyboard(handlers: KeyboardHandlers): void {
  const { onStepDay, onStepSitting, onToday, onPage, onToggleQuiet, onToggleHelp, onEscape } = handlers;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === '[') { onStepDay(-1); return; }
      if (event.key === ']') { onStepDay(1); return; }
      if (event.key === 't' || event.key === 'T') { onToday(); return; }
      if (event.key === 'q' || event.key === 'Q') { onToggleQuiet(); return; }
      if (event.key === '?') { onToggleHelp(); return; }
      if (event.key === 'Escape') { onEscape(); return; }
      if (event.key === 'ArrowLeft') { onStepSitting(-1); return; }
      if (event.key === 'ArrowRight') { onStepSitting(1); return; }
      const index = Number(event.key);
      if (Number.isInteger(index) && index >= 1 && index <= PAGES.length) {
        onPage(PAGES[index - 1]!);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStepDay, onStepSitting, onToday, onPage, onToggleQuiet, onToggleHelp, onEscape]);
}
