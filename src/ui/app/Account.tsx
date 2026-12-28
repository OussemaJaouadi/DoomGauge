// The account block at the foot of the sidebar, after Kokonut UI's profile dropdown: initials
// avatar, name, a quiet subtitle, chevrons; a rounded menu with theme, settings, export, keys.
// There is no account. It is the owner and this browser.

import { ChevronsUpDown, Download, Keyboard, Settings as SettingsIcon } from 'lucide-react';

import { copy } from '../copy';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '../components/dropdown-menu';
import { ToggleGroup, ToggleGroupItem } from '../components/toggle-group';
import { cn } from '../lib/cn';
import { THEME_PREFERENCES } from '../theme';
import { useTheme } from '../ThemeSwitch';

interface AccountProps {
  name: string;
  subtitle: string;
  collapsed: boolean;
  /** The settings page is open; the block shows it. */
  active?: boolean;
  onSettings: () => void;
  onExport: () => void;
  onKeys: () => void;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length >= 2 ? `${parts[0]![0]}${parts[1]![0]}` : (parts[0] ?? 'Y').slice(0, 2);
  return letters.toUpperCase();
}

export function Account({ name, subtitle, collapsed, active = false, onSettings, onExport, onKeys }: AccountProps) {
  const [preference, choose] = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'group flex w-full items-center gap-2.5 rounded-2xl border bg-card text-left outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent motion-reduce:transition-none',
            collapsed ? 'justify-center p-1.5' : 'p-2 pr-3',
            active && 'border-run/60',
          )}
          aria-label={collapsed ? name : undefined}
        >
          <span className="relative inline-flex size-8 flex-none items-center justify-center rounded-full bg-run/20 font-mono text-xs font-semibold text-run">
            {initials(name)}
            <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-run ring-2 ring-card" aria-hidden="true" />
          </span>
          {collapsed ? null : (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{name}</span>
                <span className="truncate text-xs leading-4 text-muted-foreground">{subtitle}</span>
              </span>
              <ChevronsUpDown className="size-4 flex-none text-muted-foreground transition-opacity group-data-[state=open]:opacity-0" aria-hidden="true" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-72">
        <div className="flex items-center gap-3 px-2.5 pb-3 pt-2.5">
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-run/20 font-mono text-sm font-semibold text-run">{initials(name)}</span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
          </span>
          <span className="ml-auto text-xs text-muted-foreground">local</span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{copy.theme.group}</DropdownMenuLabel>
        <div className="px-2.5 pb-1.5">
          <ToggleGroup type="single" value={preference} onValueChange={(next) => { if (next) choose(next as typeof preference); }} className="h-8 w-full rounded-[10px] bg-accent p-0.5 [&>button]:flex-1 [&>button]:rounded-[8px] [&>button[data-state=on]]:bg-card [&>button[data-state=on]]:shadow-sm" aria-label={copy.theme.group}>
            {THEME_PREFERENCES.map((option) => <ToggleGroupItem key={option} value={option} className="text-xs">{copy.theme[option]}</ToggleGroupItem>)}
          </ToggleGroup>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSettings}><SettingsIcon />{copy.app.nav.settings}<DropdownMenuShortcut>8</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onExport}><Download />{copy.exportVisits}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onKeys}><Keyboard />{copy.app.keysTitle}<DropdownMenuShortcut>?</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="px-2.5 pb-1.5 pt-1 text-xs text-muted-foreground">{copy.review.footer.local}</div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
