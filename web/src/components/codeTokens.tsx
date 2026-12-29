// Real string-based syntax tokenizers for JSON, Shell, and Markdown.
// Renders the exact source strings verbatim so previews and copied artifacts never diverge.

import type { ReactNode } from 'react';

import { cn } from '../lib/cn';

function tokenizeJsonLine(line: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const regex = /("(?:\\.|[^"\\])*")(\s*:)?|(\b\d+(?:\.\d+)?\b)|([{}\[\],:])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > last) {
      tokens.push(line.slice(last, match.index));
    }
    const [full, str, colon, num, punct] = match;
    if (str !== undefined) {
      if (colon) {
        tokens.push(<span key={idx++} style={{ color: 'var(--syn-key)' }}>{str}</span>);
        tokens.push(<span key={idx++} style={{ color: 'var(--syn-punct)' }}>{colon}</span>);
      } else {
        const isAlarm = str === '"alarms"';
        tokens.push(
          <span
            key={idx++}
            className={isAlarm ? 'font-semibold' : undefined}
            style={{ color: isAlarm ? 'var(--syn-number)' : 'var(--syn-string)' }}
          >
            {str}
          </span>,
        );
      }
    } else if (num !== undefined) {
      tokens.push(<span key={idx++} style={{ color: 'var(--syn-number)' }}>{num}</span>);
    } else if (punct !== undefined) {
      tokens.push(<span key={idx++} style={{ color: 'var(--syn-punct)' }}>{punct}</span>);
    } else {
      tokens.push(full);
    }
    last = match.index + full.length;
  }
  if (last < line.length) tokens.push(line.slice(last));
  return tokens;
}

export function HighlightedJson({
  code,
  highlightSubstring,
  showLineNumbers = false,
  className,
}: {
  code: string;
  highlightSubstring?: string;
  showLineNumbers?: boolean;
  className?: string;
}) {
  const lines = code.split('\n');
  return (
    <pre className={cn('m-0 max-h-[360px] overflow-auto rounded-[10px] border bg-surface/75 p-4 font-mono text-xs leading-[1.68] text-foreground [scrollbar-width:thin]', className)}>
      <code>
        {lines.map((line, i) => {
          const highlighted = highlightSubstring ? line.includes(highlightSubstring) : false;
          return (
            <span
              key={i}
              className={highlighted ? '-mx-4 flex px-4' : 'flex'}
              style={highlighted ? { background: 'var(--syn-highlight-bg)' } : undefined}
            >
              {showLineNumbers ? (
                <span className="mr-3.5 inline-block w-5 shrink-0 select-none text-right opacity-40" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
              ) : null}
              <span className="min-w-0 flex-1 whitespace-pre">{tokenizeJsonLine(line)}</span>
            </span>
          );
        })}
      </code>
    </pre>
  );
}

export function HighlightedShell({ code, className }: { code: string; className?: string }) {
  const lines = code.split('\n');
  return (
    <pre className={cn('m-0 min-w-0 overflow-x-auto rounded-[10px] bg-surface p-4 font-mono text-xs leading-[1.75] text-foreground', className)}>
      <code>
        {lines.map((line, lineIdx) => {
          const parts = line.split(/(\s+)/);
          let expectCmd = true;
          return (
            <span key={lineIdx} className="block">
              <span style={{ color: 'var(--syn-punct)' }}>$ </span>
              {parts.map((part, i) => {
                if (/^\s+$/.test(part)) return part;
                if (part === '&&' || part === '|') {
                  expectCmd = true;
                  return <span key={i} style={{ color: 'var(--syn-op)' }}>{part}</span>;
                }
                if (expectCmd) {
                  expectCmd = false;
                  return <span key={i} className="font-medium" style={{ color: 'var(--syn-cmd)' }}>{part}</span>;
                }
                if (part.startsWith('https://')) {
                  return <span key={i} style={{ color: 'var(--syn-string)' }}>{part}</span>;
                }
                return <span key={i}>{part}</span>;
              })}
            </span>
          );
        })}
      </code>
    </pre>
  );
}

export function HighlightedMarkdown({ code, className }: { code: string; className?: string }) {
  const lines = code.split('\n');
  let inFrontmatter = false;

  return (
    <pre
      className={cn(
        'm-0 max-h-[340px] min-w-0 overflow-y-auto whitespace-pre-wrap break-words rounded-[10px] border bg-surface/75 p-4 font-mono text-xs leading-[1.68] text-foreground [scrollbar-width:thin]',
        className,
      )}
    >
      <code>
        {lines.map((line, i) => {
          if (line === '---') {
            inFrontmatter = !inFrontmatter;
            return <span key={i} className="block" style={{ color: 'var(--syn-punct)' }}>{line}</span>;
          }
          if (inFrontmatter) {
            const sep = line.indexOf(':');
            if (sep > 0) {
              const key = line.slice(0, sep);
              const rest = line.slice(sep + 1);
              return (
                <span key={i} className="block">
                  <span style={{ color: 'var(--syn-key)' }}>{key}</span>
                  <span style={{ color: 'var(--syn-punct)' }}>:</span>
                  <span style={{ color: /^\s*"/.test(rest) ? 'var(--syn-string)' : 'var(--syn-number)' }}>{rest}</span>
                </span>
              );
            }
          }
          if (line.startsWith('#')) {
            return <span key={i} className="block font-semibold" style={{ color: 'var(--syn-cmd)' }}>{line}</span>;
          }
          if (line.startsWith('>')) {
            return <span key={i} className="block" style={{ color: 'var(--syn-comment)' }}>{line}</span>;
          }
          if (line.startsWith('- ')) {
            const colon = line.indexOf(':');
            if (colon > 2) {
              return (
                <span key={i} className="block">
                  <span style={{ color: 'var(--syn-op)' }}>- </span>
                  <span style={{ color: 'var(--syn-key)' }}>{line.slice(2, colon + 1)}</span>
                  <span>{line.slice(colon + 1)}</span>
                </span>
              );
            }
          }
          return <span key={i} className="block">{line || '\u00A0'}</span>;
        })}
      </code>
    </pre>
  );
}
