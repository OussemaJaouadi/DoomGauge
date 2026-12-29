// Closed Shadow DOM stylesheet and compact time formatters for the opt-in Reel Mirror.

export function formatMirrorShort(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(sec / 60);
  if (min === 0) return `${sec}s`;
  const hrs = Math.floor(min / 60);
  return hrs === 0 ? `${min}m` : `${hrs}h ${String(min % 60).padStart(2, '0')}m`;
}

export function formatMirrorNow(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const MIRROR_STYLE = `:host{all:initial}
.dg-pill{position:fixed;right:20px;bottom:20px;z-index:2147483646;display:inline-flex;align-items:center;gap:10px;padding:7px 11px;border:1px solid rgba(241,243,245,.16);border-left:3px solid #E2E8F0;background:rgba(11,12,14,.92);color:#F1F3F5;font:500 12px/1.2 ui-monospace,'Spline Sans Mono',Menlo,monospace;font-variant-numeric:tabular-nums;cursor:pointer;transition:opacity 180ms ease}
.dg-pill.pull{border-left-color:#4C8BF5}.dg-pill.late{border-left-color:#E05A5A}.dg-muted{color:#8A929E;font-weight:400}
.dg-pulse{position:fixed;right:20px;bottom:20px;z-index:2147483646;padding:6px 12px;border:1px solid rgba(241,243,245,.14);border-bottom:2px solid #8A929E;background:rgba(11,12,14,.92);color:#F1F3F5;font:500 12px/1.2 ui-monospace,'Spline Sans Mono',Menlo,monospace;font-variant-numeric:tabular-nums;pointer-events:none;transition:opacity 220ms ease}
.dg-pulse.late{border-bottom-color:#E05A5A}
.dg-edge{position:fixed;right:0;bottom:0;width:3px;z-index:2147483645;background:#E2E8F0;opacity:.65;pointer-events:none;transition:height 300ms ease,opacity 200ms ease}
.dg-edge.soft{background:repeating-linear-gradient(to top,#8A929E 0 4px,transparent 4px 8px)}
.dg-edge.pull{background:#4C8BF5}.dg-edge.late{background:#E05A5A;opacity:.85}
.dg-airlock{position:fixed;right:20px;bottom:64px;z-index:2147483647;width:312px;padding:18px 20px;border:1px solid rgba(241,243,245,.2);border-top:2px solid #4C8BF5;background:rgba(11,12,14,.96);color:#F1F3F5;font-family:system-ui,-apple-system,sans-serif}
.dg-airlock.late{border-top-color:#E05A5A}
.dg-top{display:flex;align-items:baseline;justify-content:space-between;margin:0 0 6px}
.dg-big{font:600 28px/1 ui-monospace,'Spline Sans Mono',Menlo,monospace;font-variant-numeric:tabular-nums;margin:0}
.dg-clock{font:400 12px/1 ui-monospace,'Spline Sans Mono',Menlo,monospace;color:#8A929E}
.dg-x{background:none;border:0;color:#8A929E;font:400 16px/1 sans-serif;cursor:pointer;padding:0 2px}.dg-x:hover{color:#FFF}
.dg-sub{font-size:13px;color:#8A929E;margin:0 0 14px;line-height:1.45}.dg-actions{display:flex;gap:16px;align-items:center}
.dg-btn{background:none;border:0;border-bottom:1px solid transparent;padding:4px 0;color:#F1F3F5;font:500 12px/1.2 ui-monospace,Menlo,monospace;cursor:pointer}
.dg-btn.primary{border-bottom-color:#F1F3F5}.dg-btn.secondary{color:#8A929E}.dg-btn:disabled{opacity:.45;cursor:default}.dg-btn:hover:not(:disabled){color:#FFF}
@media(prefers-reduced-motion:reduce){.dg-pill,.dg-pulse,.dg-edge{transition:none}}`;
