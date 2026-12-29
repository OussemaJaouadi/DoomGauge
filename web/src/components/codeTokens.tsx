// Lightweight, token-driven syntax highlighters for JSON, Shell, and Markdown specimens.
// Uses semantic CSS variables (--syn-*) so both Daylight Paper and Warm Studio Dark stay legible.

import { cn } from '../lib/cn';

/** Syntax-highlighted Chrome manifest.json with the permissions line visually anchored. */
export function HighlightedManifest() {
  return (
    <pre className="m-0 overflow-x-auto rounded-[10px] bg-surface p-4 font-mono text-xs leading-[1.7] text-foreground">
      <code>
        <span style={{ color: 'var(--syn-punct)' }}>{'{'}</span>
        {'\n'}
        {'  '}
        <span style={{ color: 'var(--syn-key)' }}>&quot;manifest_version&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: </span>
        <span style={{ color: 'var(--syn-number)' }}>3</span>
        <span style={{ color: 'var(--syn-punct)' }}>,</span>
        {'\n'}
        {'  '}
        <span style={{ color: 'var(--syn-key)' }}>&quot;name&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: </span>
        <span style={{ color: 'var(--syn-string)' }}>&quot;DoomGauge&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>,</span>
        {'\n'}
        {'  '}
        <span style={{ color: 'var(--syn-key)' }}>&quot;version&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: </span>
        <span style={{ color: 'var(--syn-string)' }}>&quot;1.0.0&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>,</span>
        {'\n'}
        <span
          className="-mx-4 block px-4"
          style={{ background: 'var(--syn-highlight-bg)' }}
        >
          {'  '}
          <span style={{ color: 'var(--syn-key)' }}>&quot;permissions&quot;</span>
          <span style={{ color: 'var(--syn-punct)' }}>: [</span>
          <span className="font-semibold" style={{ color: 'var(--syn-number)' }}>&quot;alarms&quot;</span>
          <span style={{ color: 'var(--syn-punct)' }}>],</span>
        </span>
        {'  '}
        <span style={{ color: 'var(--syn-key)' }}>&quot;host_permissions&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: [</span>
        {'\n'}
        {'    '}
        <span style={{ color: 'var(--syn-string)' }}>&quot;https://www.youtube.com/*&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>,</span>
        {'\n'}
        {'    '}
        <span style={{ color: 'var(--syn-string)' }}>&quot;https://www.instagram.com/*&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>,</span>
        {'\n'}
        {'    '}
        <span style={{ color: 'var(--syn-string)' }}>&quot;https://www.facebook.com/*&quot;</span>
        {'\n'}
        {'  '}
        <span style={{ color: 'var(--syn-punct)' }}>],</span>
        {'\n'}
        {'  '}
        <span style={{ color: 'var(--syn-key)' }}>&quot;commands&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: {'{'}</span>
        {'\n'}
        {'    '}
        <span style={{ color: 'var(--syn-key)' }}>&quot;open-app&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: {'{'} </span>
        <span style={{ color: 'var(--syn-key)' }}>&quot;default&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}>: </span>
        <span style={{ color: 'var(--syn-string)' }}>&quot;Alt+Shift+D&quot;</span>
        <span style={{ color: 'var(--syn-punct)' }}> {'}'}</span>
        {'\n'}
        {'  '}
        <span style={{ color: 'var(--syn-punct)' }}>{'}'}</span>
        {'\n'}
        <span style={{ color: 'var(--syn-punct)' }}>{'}'}</span>
      </code>
    </pre>
  );
}

/** Syntax-highlighted local build command block. */
export function HighlightedInstallCommand({ className }: { className?: string }) {
  return (
    <pre className={cn('m-0 min-w-0 overflow-x-auto rounded-[10px] bg-surface p-4 font-mono text-xs leading-[1.75] text-foreground', className)}>
      <code>
        <span style={{ color: 'var(--syn-punct)' }}>$ </span>
        <span className="font-medium" style={{ color: 'var(--syn-cmd)' }}>git</span>
        <span> clone </span>
        <span style={{ color: 'var(--syn-string)' }}>https://github.com/OussemaJaouadi/DoomGauge.git</span>
        {'\n'}
        <span style={{ color: 'var(--syn-punct)' }}>$ </span>
        <span className="font-medium" style={{ color: 'var(--syn-cmd)' }}>cd</span>
        <span> DoomGauge </span>
        <span style={{ color: 'var(--syn-op)' }}>&amp;&amp;</span>
        <span> </span>
        <span className="font-medium" style={{ color: 'var(--syn-cmd)' }}>bun</span>
        <span> install </span>
        <span style={{ color: 'var(--syn-op)' }}>&amp;&amp;</span>
        <span> </span>
        <span className="font-medium" style={{ color: 'var(--syn-cmd)' }}>bun</span>
        <span> run build</span>
      </code>
    </pre>
  );
}

/** Syntax-highlighted compact Pattern Brief Markdown excerpt (zero scrolling wall). */
export function HighlightedPatternBrief() {
  return (
    <pre className="m-0 min-w-0 overflow-x-auto rounded-[10px] bg-surface p-4 font-mono text-xs leading-[1.72] text-foreground">
      <code>
        <span className="font-semibold" style={{ color: 'var(--syn-cmd)' }}># DoomGauge Pattern Brief</span>
        <span style={{ color: 'var(--syn-comment)' }}> (14 days)</span>
        {'\n\n'}
        <span style={{ color: 'var(--syn-punct)' }}>&gt; </span>
        <span style={{ color: 'var(--syn-comment)' }}>Factual cadence only. Zero reel IDs or URLs.</span>
        {'\n\n'}
        <span style={{ color: 'var(--syn-op)' }}>- </span>
        <span style={{ color: 'var(--syn-key)' }}>Active days:</span>
        <span> </span>
        <span style={{ color: 'var(--syn-number)' }}>13 / 14</span>
        <span style={{ color: 'var(--syn-comment)' }}> (34m typical day)</span>
        {'\n'}
        <span style={{ color: 'var(--syn-op)' }}>- </span>
        <span style={{ color: 'var(--syn-key)' }}>Sitting shape:</span>
        <span> </span>
        <span style={{ color: 'var(--syn-number)' }}>31</span>
        <span> breaks, </span>
        <span className="font-medium" style={{ color: 'var(--syn-cmd)' }}>7 deep pulls</span>
        <span style={{ color: 'var(--syn-comment)' }}> (58% of time)</span>
        {'\n'}
        <span style={{ color: 'var(--syn-op)' }}>- </span>
        <span style={{ color: 'var(--syn-key)' }}>Fast skips &lt;3s:</span>
        <span> </span>
        <span style={{ color: 'var(--syn-number)' }}>36%</span>
        <span style={{ color: 'var(--syn-comment)' }}> · 9 cross-app hops</span>
        {'\n'}
        <span style={{ color: 'var(--syn-op)' }}>- </span>
        <span style={{ color: 'var(--syn-key)' }}>Rebounds ≤15m:</span>
        <span> </span>
        <span style={{ color: 'var(--syn-number)' }}>14</span>
        <span style={{ color: 'var(--syn-comment)' }}> (5 within 5m, 8 after tab close)</span>
        {'\n'}
        <span style={{ color: 'var(--syn-op)' }}>- </span>
        <span style={{ color: 'var(--syn-key)' }}>Wind-down edge:</span>
        <span> </span>
        <span style={{ color: 'var(--syn-string)' }}>00:00</span>
        <span style={{ color: 'var(--syn-comment)' }}> (personal cutoff)</span>
      </code>
    </pre>
  );
}
