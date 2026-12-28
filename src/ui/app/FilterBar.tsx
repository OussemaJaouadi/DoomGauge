// Filter bar after ReUI's basic Filters: an "Add filter" trigger, one chip per rule showing
// attribute · condition · values, each chip opening its own editor, dashed while incomplete,
// a clear action. Rules are the owner's view, kept in the URL by the caller.

import { Check, Plus, X } from 'lucide-react';
import { useState } from 'react';

import { type Platform } from '../../shared/visit';
import {
  FIELD_OPTIONS,
  FILTER_FIELDS,
  NUMBER_OPERATORS,
  SET_OPERATORS,
  defaultOperator,
  isComplete,
  isSetField,
  type FilterField,
  type FilterOperator,
  type FilterRule,
} from '../analysis/filters';
import { Button } from '../components/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '../components/popover';
import { ToggleGroup, ToggleGroupItem } from '../components/toggle-group';
import { copy } from '../copy';
import { Swatch } from '../glyphs';
import { cn } from '../lib/cn';

interface FilterBarProps {
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
  /** Fields the page does not offer, e.g. platform on a platform page. */
  hidden?: FilterField[];
}

function optionLabel(field: FilterField, value: string): string {
  if (field === 'platform') return copy.platforms[value as Platform];
  if (field === 'daypart') return copy.review.dayparts[value as keyof typeof copy.review.dayparts];
  if (field === 'class') return copy.classes[value as keyof typeof copy.classes];
  return value;
}

function optionSwatch(field: FilterField, value: string) {
  if (field === 'platform') return <Swatch kind={value as Platform} />;
  if (field === 'daypart' && (value === 'night' || value === 'evening')) return <Swatch kind="night" />;
  return null;
}

function ruleText(rule: FilterRule): string {
  const f = copy.review.filterUi;
  if (!isComplete(rule)) return f.selectValues;
  if (rule.field === 'active') return `${f.operators[rule.operator]} ${rule.values[0]} min`;
  const names = rule.values.map((value) => optionLabel(rule.field, value));
  return `${f.operators[rule.operator]} ${names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ')}`;
}

function RuleEditor({ rule, onChange }: { rule: FilterRule; onChange: (next: FilterRule) => void }) {
  const f = copy.review.filterUi;
  const operators: readonly FilterOperator[] = isSetField(rule.field) ? SET_OPERATORS : NUMBER_OPERATORS;
  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup type="single" value={rule.operator} onValueChange={(next) => { if (next) onChange({ ...rule, operator: next as FilterOperator }); }} aria-label={f.condition}>
        {operators.map((operator) => <ToggleGroupItem key={operator} value={operator} className="flex-1">{f.operators[operator]}</ToggleGroupItem>)}
      </ToggleGroup>
      {isSetField(rule.field) ? (
        <div className="flex flex-col" role="group" aria-label={f.fields[rule.field]}>
          {FIELD_OPTIONS[rule.field].map((value) => {
            const on = rule.values.includes(value);
            return (
              <button
                key={value}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => onChange({ ...rule, values: on ? rule.values.filter((entry) => entry !== value) : [...rule.values, value] })}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent motion-reduce:transition-none"
              >
                <span className={cn('inline-flex size-4 items-center justify-center rounded-sm border', on && 'border-foreground bg-foreground text-background')}>{on ? <Check className="size-3" strokeWidth={2.5} aria-hidden="true" /> : null}</span>
                {optionSwatch(rule.field, value)}
                <span>{optionLabel(rule.field, value)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            className="h-8 w-24 rounded-md border bg-card px-2 font-mono text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={rule.values[0] ?? ''}
            onChange={(event) => onChange({ ...rule, values: event.target.value === '' ? [] : [event.target.value] })}
            aria-label={f.minutes}
          />
          <span className="text-muted-foreground">{f.minutes}</span>
        </label>
      )}
    </div>
  );
}

export function FilterBar({ rules, onChange, hidden = [] }: FilterBarProps) {
  const f = copy.review.filterUi;
  const [openIndex, setOpenIndex] = useState<number | undefined>(undefined);
  const fields = FILTER_FIELDS.filter((field) => !hidden.includes(field));
  const update = (index: number, next: FilterRule) => onChange(rules.map((rule, position) => (position === index ? next : rule)));
  const remove = (index: number) => onChange(rules.filter((_, position) => position !== index));
  const add = (field: FilterField) => {
    onChange([...rules, { field, operator: defaultOperator(field), values: [] }]);
    setOpenIndex(rules.length);
  };
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={f.title}>
      {rules.map((rule, index) => (
        <Popover key={`${rule.field}-${index}`} open={openIndex === index} onOpenChange={(open) => setOpenIndex(open ? index : undefined)}>
          <span className={cn('inline-flex h-8 items-stretch overflow-hidden rounded-md border bg-card text-sm', !isComplete(rule) && 'border-dashed')}>
            <PopoverTrigger asChild>
              <button type="button" className="inline-flex cursor-pointer items-center gap-1.5 px-2.5 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none">
                <span className="text-muted-foreground">{f.fields[rule.field]}</span>
                <span className={cn(!isComplete(rule) && 'text-muted-foreground')}>{ruleText(rule)}</span>
              </button>
            </PopoverTrigger>
            <button type="button" className="inline-flex w-7 cursor-pointer items-center justify-center border-l text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none" onClick={() => remove(index)} aria-label={f.remove}>
              <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          </span>
          <PopoverContent className="w-72 p-3">
            <RuleEditor rule={rule} onChange={(next) => update(index, next)} />
          </PopoverContent>
        </Popover>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={rules.length === 0 ? 'default' : 'ghost'} size="sm" className="gap-1.5"><Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />{f.add}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-48">
          {fields.map((field) => <DropdownMenuItem key={field} onSelect={() => add(field)}>{f.fields[field]}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      {rules.length > 0 ? <Button variant="ghost" size="sm" onClick={() => onChange([])}>{f.clear}</Button> : null}
    </div>
  );
}
