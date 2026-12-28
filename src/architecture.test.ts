// Automated module-boundary fitness tests. Enforces the acyclic layer DAG, pure leaf layers,
// `#activity` adapter parity, `Visit` field parity, and zero dead legacy files.

import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out.sort();
}

const ALL_FILES = walk(SRC);
const FILE_SET = new Set(ALL_FILES);
const NON_TEST = ALL_FILES.filter((file) => !/\.test\.tsx?$/.test(file));
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;

function resolveSpec(from: string, spec: string): string | null {
  if (spec === '#activity') {
    return '#activity';
  }
  if (!spec.startsWith('.')) {
    return null;
  }
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (FILE_SET.has(candidate)) {
      return relative(ROOT, candidate);
    }
  }
  return null;
}

function getImports(file: string): { spec: string; target: string | null; line: number }[] {
  const text = readFileSync(file, 'utf8');
  const out: { spec: string; target: string | null; line: number }[] = [];
  IMPORT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = IMPORT_RE.exec(text)) !== null) {
    if (!match[0].includes('from') && !/^import\s+['"]/.test(match[0])) {
      continue;
    }
    out.push({
      spec: match[1]!,
      target: resolveSpec(file, match[1]!),
      line: text.slice(0, match.index).split(/\r?\n/).length,
    });
  }
  return out;
}

function extractVisitFields(): { visit: string[]; parse: string[]; publicVisit: string[] } {
  const visitText = readFileSync(join(SRC, 'shared/visit.ts'), 'utf8');
  const body = visitText.match(/export interface Visit\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
  const visit = [...body.matchAll(/^\s{2}([a-zA-Z_]\w*)\??:/gm)].map((match) => match[1]!).sort();

  const parseText = readFileSync(join(SRC, 'shared/parseVisit.ts'), 'utf8');
  const parseFn = parseText.slice(parseText.indexOf('export function parseVisit'));
  const parse = [...parseFn.matchAll(/\bvisit\.([a-zA-Z_]\w*)\s*=|^\s{4}([a-zA-Z_]\w*)(?:[:,])/gm)]
    .map((match) => match[1] ?? match[2]!)
    .filter((key) => visit.includes(key));

  const readText = readFileSync(join(SRC, 'background/readActivity.ts'), 'utf8');
  const pubFn = readText.slice(readText.indexOf('function publicVisit'), readText.indexOf('export interface VisitWindow'));
  const publicVisit = [...pubFn.matchAll(/\bvisit\.([a-zA-Z_]\w*)\s*=|^\s{4}([a-zA-Z_]\w*):/gm)]
    .map((match) => match[1] ?? match[2]!);

  return {
    visit,
    parse: [...new Set(parse)].sort(),
    publicVisit: [...new Set(publicVisit)].sort(),
  };
}

describe('module boundaries', () => {
  test('layer DAG directionality (shared, collector, background, analysis, components)', () => {
    const violations: string[] = [];
    const allowed: Record<string, string[]> = {
      'src/shared/': ['src/shared/'],
      'src/collector/': ['src/collector/', 'src/shared/'],
      'src/background/': ['src/background/', 'src/shared/'],
      'src/ui/analysis/': ['src/ui/analysis/', 'src/shared/'],
      'src/ui/components/': ['src/ui/components/', 'src/ui/lib/'],
    };
    for (const file of NON_TEST) {
      const rel = relative(ROOT, file);
      const prefix = Object.keys(allowed).find((key) => rel.startsWith(key));
      if (!prefix) {
        continue;
      }
      for (const imp of getImports(file)) {
        if (!imp.target) {
          continue;
        }
        if (!allowed[prefix]!.some((ok) => imp.target!.startsWith(ok))) {
          violations.push(`${rel}:${imp.line} -> ${imp.target}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test('zero file-level circular dependencies', () => {
    const adj = new Map(
      NON_TEST.map((file) => [
        relative(ROOT, file),
        getImports(file).flatMap((imp) => (imp.target && imp.target !== '#activity' ? [imp.target] : [])),
      ]),
    );
    const visited = new Set<string>();
    const active = new Set<string>();
    const cycles: string[] = [];
    const dfs = (node: string, stack: string[]) => {
      visited.add(node);
      active.add(node);
      for (const next of adj.get(node) ?? []) {
        if (active.has(next)) {
          cycles.push([...stack.slice(stack.indexOf(next)), next].join(' -> '));
        } else if (!visited.has(next)) {
          dfs(next, [...stack, next]);
        }
      }
      active.delete(node);
    };
    for (const node of adj.keys()) {
      if (!visited.has(node)) {
        dfs(node, [node]);
      }
    }
    expect(cycles).toEqual([]);
  });

  test('zero fixture imports outside #activity alias', () => {
    const violations: string[] = [];
    for (const file of ALL_FILES) {
      const rel = relative(ROOT, file);
      for (const imp of getImports(file)) {
        if (imp.target?.includes('activitySource.fixtures')) {
          violations.push(`${rel}:${imp.line} -> ${imp.spec}`);
        }
        if (imp.target?.includes('activitySource.live') && !rel.endsWith('.test.ts')) {
          violations.push(`${rel}:${imp.line} -> ${imp.spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test('#activity live and fixtures export parity', () => {
    const exportsOf = (rel: string) =>
      [...readFileSync(join(ROOT, rel), 'utf8').matchAll(/^export\s+(?:async\s+)?function\s+([a-zA-Z_]\w*)/gm)]
        .map((match) => match[1]!)
        .sort();
    const live = exportsOf('src/ui/activitySource.live.ts').filter((name) => name !== 'collectVisits');
    const fixtures = exportsOf('src/ui/activitySource.fixtures.ts');
    expect(fixtures).toEqual(live);
  });

  test('src/shared and src/ui/analysis stay pure (zero DOM/React/IDB/chrome/storage)', () => {
    const forbiddenImport = /from\s+['"](react|react-dom|lucide-react|radix-ui|motion|node:|bun:)/;
    const forbiddenGlobal = /\b(chrome|document|localStorage|sessionStorage|indexedDB|fetch|navigator|React)\b/;
    const violations: string[] = [];
    for (const file of NON_TEST) {
      const rel = relative(ROOT, file);
      if (!rel.startsWith('src/shared/') && !rel.startsWith('src/ui/analysis/')) {
        continue;
      }
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .forEach((line, index) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('*')) {
            return;
          }
          if (forbiddenImport.test(line) || forbiddenGlobal.test(line)) {
            violations.push(`${rel}:${index + 1}: ${trimmed}`);
          }
        });
    }
    expect(violations).toEqual([]);
  });

  test('Visit field parity across visit.ts, parseVisit.ts, and readActivity.ts', () => {
    const { visit, parse, publicVisit } = extractVisitFields();
    expect(visit.length).toBeGreaterThanOrEqual(16);
    expect(parse).toEqual(visit);
    expect(publicVisit).toEqual(visit);
  });

  test('zero dead legacy files (every non-entrypoint, non-alias file has >= 1 non-test importer)', () => {
    const inbound = new Map<string, number>();
    for (const file of NON_TEST) {
      for (const imp of getImports(file)) {
        if (imp.target) {
          inbound.set(imp.target, (inbound.get(imp.target) ?? 0) + 1);
        }
      }
    }
    const skip = new Set([
      'src/ui/activitySource.live.ts',
      'src/ui/activitySource.fixtures.ts',
    ]);
    const orphans = NON_TEST.map((file) => relative(ROOT, file)).filter(
      (rel) => !rel.startsWith('src/entrypoints/') && !rel.endsWith('testSupport.ts') && !skip.has(rel) && !inbound.has(rel),
    );
    expect(orphans).toEqual([]);
  });

  test('banned folders/names stay absent and new files stay under size ceiling', () => {
    const banned = ALL_FILES.map((file) => relative(ROOT, file)).filter((rel) =>
      /\/(types|utils|config)\//.test(rel) || /\/types\.ts$/.test(rel),
    );
    expect(banned).toEqual([]);

    const grandfathered = new Set([
      'src/ui/copy.ts',
      'src/collector/collector.ts',
      'src/ui/app/charts.tsx',
      'src/ui/review/model.ts',
      'src/ui/analysis/weeks.ts',
      'src/ui/activitySource.fixtures.ts',
      'src/background/handleMessage.ts',
      'src/ui/PopupApp.tsx',
      'src/ui/glyphs.tsx',
    ]);
    const oversized = NON_TEST.filter((file) => {
      const rel = relative(ROOT, file);
      if (rel.startsWith('src/entrypoints/') || rel.endsWith('testSupport.ts') || grandfathered.has(rel)) {
        return false;
      }
      return readFileSync(file, 'utf8').split(/\r?\n/).length > 220;
    }).map((file) => relative(ROOT, file));
    expect(oversized).toEqual([]);
  });
});
