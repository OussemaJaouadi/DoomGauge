// Weight-matched 1.5px stroke icons and color-coded platform marks for the Daylight Instrument UI.

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;
export type PlatformKey = 'youtube' | 'instagram' | 'facebook' | 'tiktok';

/** 18×18 proportional Weight Canvas emblem with warm tactile rounded corners. */
export function BrandMark({ className, ...props }: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false" className={className} {...props}>
      <rect x="1.5" y="7.5" width="3.5" height="9" rx="1" fill="var(--watched)" opacity="0.55" />
      <rect x="6.5" y="2" width="5" height="14.5" rx="1" fill="var(--pull-watched)" />
      <rect x="6.5" y="2" width="5" height="2.2" rx="0.75" fill="var(--bedtime)" />
      <rect x="13" y="5.5" width="3.5" height="11" rx="1" fill="var(--watched)" />
    </svg>
  );
}

/** Color-coded platform mark for pre-attentive recognition (YouTube, Instagram, Facebook, TikTok). */
export function PlatformMark({ platform, size = 14, className }: { platform: PlatformKey; size?: number; className?: string }) {
  if (platform === 'youtube') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={className}>
        <rect x="1" y="3" width="14" height="10" rx="2.5" fill="var(--platform-youtube)" />
        <polygon points="6.6,5.6 11,8 6.6,10.4" fill="var(--raised)" />
      </svg>
    );
  }
  if (platform === 'instagram') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={className}>
        <rect x="2" y="2" width="12" height="12" rx="3.2" stroke="var(--platform-instagram)" strokeWidth="1.7" />
        <circle cx="8" cy="8" r="2.6" stroke="var(--platform-instagram)" strokeWidth="1.6" />
        <circle cx="11.4" cy="4.6" r="0.9" fill="var(--platform-instagram)" />
      </svg>
    );
  }
  if (platform === 'tiktok') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={className}>
        <rect x="1.5" y="1.5" width="13" height="13" rx="2.5" fill="var(--platform-tiktok)" />
        <path d="M9.6 4.2v5.1a2.35 2.35 0 1 1-1.7-2.25V8.6a.9.9 0 1 0 .6.85V4.2h1.1c.2 1.1 1 1.9 2.1 2.05v1.3c-.9-.08-1.6-.45-2.1-1Z" fill="var(--raised)" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={className}>
      <rect x="1.5" y="1.5" width="13" height="13" rx="2.5" fill="var(--platform-facebook)" />
      <path d="M9.4 14.5V9.3h1.8l.3-2h-2.1V6.1c0-.6.2-1 1-1h1.1V3.3c-.3 0-1-.1-1.8-.1-1.7 0-2.8 1-2.8 2.9v1.2H5.2v2h1.7v5.2" fill="var(--raised)" />
    </svg>
  );
}

export function IconQuiet({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 2.5v11" />
      <path d="M8 5.25h4.2M8 8h5.2M8 10.75h4.2" strokeWidth="1.25" />
    </svg>
  );
}

export function IconSun({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" />
    </svg>
  );
}

export function IconMoon({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M13 9.75A5.25 5.25 0 0 1 6.25 3a5.25 5.25 0 1 0 6.75 6.75Z" />
    </svg>
  );
}

export function IconArrowUpRight({ className, ...props }: IconProps) {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M5.5 4h6.5v6.5" />
      <path d="M11.5 4.5 4 12" />
    </svg>
  );
}

export function IconArrowDown({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M8 3v9.5" />
      <path d="M4.25 8.75 8 12.5l3.75-3.75" />
    </svg>
  );
}

export function IconCopy({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" />
    </svg>
  );
}

export function IconCheck({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M3.25 8.5 6.5 11.75 13 4.75" />
    </svg>
  );
}

export function IconAlert({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M8 3v6" />
      <path d="M8 12.25v.25" />
    </svg>
  );
}

export function IconClose({ className, ...props }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

export function IconShieldCheck({ className, ...props }: IconProps) {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...props}>
      <path d="M8 1.75 13 3.75v4.1c0 3-2.1 5.3-5 6.4-2.9-1.1-5-3.4-5-6.4v-4.1L8 1.75Z" />
      <path d="m5.75 8.1 1.5 1.5 3.1-3.2" />
    </svg>
  );
}
