// Quiet right-edge hairline scroll index shown only when viewport gutter exceeds 160px (>=1480px).

import { useEffect, useState } from 'react';

import { cn } from '../lib/cn';

const SECTIONS = [
  { id: 'canvas', label: 'Canvas' },
  { id: 'surfaces', label: 'App' },
  { id: 'mirror', label: 'Mirror' },
  { id: 'architecture', label: 'Privacy' },
  { id: 'install', label: 'Install' },
] as const;

export function ScrollRail() {
  const [active, setActive] = useState<string>('canvas');

  useEffect(() => {
    const elements = SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const onScroll = () => {
      if (window.scrollY < 180) {
        setActive('canvas');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 180) {
          setActive('canvas');
          return;
        }
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0, 0.25, 0.5, 1] },
    );
    for (const el of elements) observer.observe(el);
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <nav
      aria-label="Page sections"
      className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 min-[1480px]:flex"
    >
      {SECTIONS.map((section) => {
        const current = active === section.id;
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="group flex items-center gap-2.5 py-1.5 text-xs no-underline"
          >
            <span
              className={cn(
                'transition-opacity duration-150 motion-reduce:transition-none',
                current ? 'font-medium text-foreground opacity-100' : 'text-muted-foreground opacity-0 group-hover:opacity-100',
              )}
            >
              {section.label}
            </span>
            <span
              className={cn(
                'block h-px transition-opacity duration-150 motion-reduce:transition-none',
                current ? 'w-5 bg-foreground opacity-100' : 'w-2.5 bg-border-strong opacity-75 group-hover:opacity-100',
              )}
            />
          </a>
        );
      })}
    </nav>
  );
}
