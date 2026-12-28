// Filter rules over visits (R19): attribute · condition · values, applied before any computation.
// Serialises to one URL parameter so the view survives reload and back.

import { PLATFORMS, isPlatform, type Platform, type Visit } from '../../shared/visit';
import { VISIT_CLASSES, classify, type VisitClass } from './classify';
import { DAYPARTS, daypartOf, type Daypart } from './dayparts';

export const FILTER_FIELDS = ['platform', 'daypart', 'class', 'active'] as const;
export type FilterField = (typeof FILTER_FIELDS)[number];
export const SET_OPERATORS = ['in', 'notin'] as const;
export const NUMBER_OPERATORS = ['gte', 'lte'] as const;
export type FilterOperator = (typeof SET_OPERATORS)[number] | (typeof NUMBER_OPERATORS)[number];

export interface FilterRule {
  field: FilterField;
  operator: FilterOperator;
  /** Option ids for set fields; one number as text for `active` (minutes). Empty means incomplete. */
  values: string[];
}

export const FIELD_OPTIONS: Record<Exclude<FilterField, 'active'>, readonly string[]> = {
  platform: PLATFORMS,
  daypart: DAYPARTS,
  class: VISIT_CLASSES,
};

export function isSetField(field: FilterField): field is Exclude<FilterField, 'active'> {
  return field !== 'active';
}

export function defaultOperator(field: FilterField): FilterOperator {
  return isSetField(field) ? 'in' : 'gte';
}

const MAX_RULES = 16;
const MAX_RULE_VALUES = 16;

function isValidNumberText(value: string | undefined): boolean {
  if (value === undefined || value.trim() === '') {
    return false;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0;
}

export function isComplete(rule: FilterRule): boolean {
  if (isSetField(rule.field)) {
    return rule.values.length > 0;
  }
  return rule.values.length === 1 && isValidNumberText(rule.values[0]);
}

function matches(visit: Visit, rule: FilterRule): boolean {
  if (!isComplete(rule)) {
    return true;
  }
  if (rule.field === 'active') {
    const minutes = visit.activeMs / 60_000;
    const bound = Number(rule.values[0]);
    return rule.operator === 'lte' ? minutes <= bound : minutes >= bound;
  }
  const actual = rule.field === 'platform' ? visit.platform : rule.field === 'daypart' ? daypartOf(visit.startedAt) : classify(visit);
  const inSet = rule.values.includes(actual);
  return rule.operator === 'notin' ? !inSet : inSet;
}

/** Visits that satisfy every complete rule. Incomplete rules are skipped. */
export function applyRules(visits: Visit[], rules: FilterRule[]): Visit[] {
  const active = rules.filter(isComplete);
  return active.length === 0 ? visits : visits.filter((visit) => active.every((rule) => matches(visit, rule)));
}

export function activeRuleCount(rules: FilterRule[]): number {
  return rules.filter(isComplete).length;
}

/** `platform:in:youtube,instagram;active:gte:5` */
export function serializeRules(rules: FilterRule[]): string {
  return rules.map((rule) => `${rule.field}:${rule.operator}:${rule.values.join(',')}`).join(';');
}

export function parseRules(text: string | null | undefined): FilterRule[] {
  if (!text) {
    return [];
  }
  const rules: FilterRule[] = [];
  for (const part of text.split(';').slice(0, MAX_RULES)) {
    const [field, operator, raw = ''] = part.split(':');
    if (!(FILTER_FIELDS as readonly string[]).includes(field ?? '')) {
      continue;
    }
    const typed = field as FilterField;
    const operators: readonly string[] = isSetField(typed) ? SET_OPERATORS : NUMBER_OPERATORS;
    if (!operators.includes(operator ?? '')) {
      continue;
    }
    const values = raw.split(',').filter(Boolean).slice(0, MAX_RULE_VALUES);
    if (isSetField(typed)) {
      const allowed = FIELD_OPTIONS[typed] as readonly string[];
      rules.push({ field: typed, operator: operator as FilterOperator, values: values.filter((value) => allowed.includes(value)) });
    } else {
      rules.push({ field: typed, operator: operator as FilterOperator, values: values.slice(0, 1).filter(isValidNumberText) });
    }
  }
  return rules;
}

/** Platforms a rule set pins to, for pages that need one platform (undefined when not exactly pinned). */
export function pinnedPlatforms(rules: FilterRule[]): Set<Platform> {
  const set = new Set<Platform>();
  for (const rule of rules) {
    if (rule.field === 'platform' && rule.operator === 'in' && isComplete(rule)) {
      for (const value of rule.values) if (isPlatform(value)) set.add(value);
    }
  }
  return set;
}

export type { Daypart, VisitClass };
