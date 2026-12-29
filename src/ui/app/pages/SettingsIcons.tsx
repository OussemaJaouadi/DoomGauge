// Crisp 15px stroke icons for Settings rows, segmented controls, and local data actions.

import type { ReactNode } from 'react';

function Svg({ children, className = 'h-[15px] w-[15px] shrink-0' }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

export const IconMoon = () => <Svg><path d="M12.8 9.8A5.4 5.4 0 0 1 6.2 3.2a5.4 5.4 0 1 0 6.6 6.6Z" /></Svg>;
export const IconSun = () => (
  <Svg>
    <circle cx="8" cy="8" r="2.6" />
    <path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" />
  </Svg>
);
export const IconMonitor = () => (
  <Svg>
    <rect x="2" y="2.6" width="12" height="8.2" rx="1.2" />
    <path d="M5.5 13.4h5M8 10.8v2.6" />
  </Svg>
);
export const IconTimer = () => (
  <Svg>
    <circle cx="8" cy="9" r="5" />
    <path d="M8 6.4V9l1.8 1.2M6.4 2h3.2" />
  </Svg>
);
export const IconRuler = () => (
  <Svg>
    <rect x="2" y="5.5" width="12" height="5" rx="1" />
    <path d="M5 5.5v2M8 5.5v2.6M11 5.5v2" />
  </Svg>
);
export const IconEye = () => (
  <Svg>
    <path d="M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4Z" />
    <circle cx="8" cy="8" r="1.7" />
  </Svg>
);
export const IconPause = () => (
  <Svg>
    <circle cx="8" cy="8" r="5.8" />
    <path d="M6.4 5.8v4.4M9.6 5.8v4.4" />
  </Svg>
);
export const IconBell = () => (
  <Svg>
    <circle cx="8" cy="8" r="2.6" />
    <path d="M8 2.2v1.2M8 12.6v1.2M2.2 8h1.2M12.6 8h1.2" />
  </Svg>
);
export const IconHome = () => (
  <Svg>
    <path d="M2.5 7.4 8 2.6l5.5 4.8V13a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V7.4Z" />
  </Svg>
);
export const IconContrast = () => (
  <Svg>
    <circle cx="8" cy="8" r="5.6" />
    <path d="M8 2.4v11.2A5.6 5.6 0 0 0 8 2.4Z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconDownload = () => (
  <Svg>
    <path d="M8 2.5v7.5M5.2 7.4 8 10.2l2.8-2.8M2.8 12.8h10.4" />
  </Svg>
);
export const IconUpload = () => (
  <Svg>
    <path d="M8 10V2.5M5.2 5.2 8 2.4l2.8 2.8M2.8 12.8h10.4" />
  </Svg>
);
export const IconFile = () => (
  <Svg>
    <path d="M4 2.2h5.2l2.8 2.8v8.8H4V2.2Z" />
    <path d="M9 2.2V5h3M5.8 8h4.4M5.8 10.5h3" />
  </Svg>
);
export const IconDatabase = () => (
  <Svg>
    <ellipse cx="8" cy="4.2" rx="4.8" ry="1.8" />
    <path d="M3.2 4.2v7.6c0 1 2.15 1.8 4.8 1.8s4.8-.8 4.8-1.8V4.2" />
    <path d="M3.2 8c0 1 2.15 1.8 4.8 1.8s4.8-.8 4.8-1.8" />
  </Svg>
);
export const IconShield = () => (
  <Svg>
    <path d="M8 2.1 13 4v3.8c0 3.1-2.1 5.1-5 6.1-2.9-1-5-3-5-6.1V4l5-1.9Z" />
    <path d="m6 8.1 1.4 1.4L10.3 6.6" />
  </Svg>
);
