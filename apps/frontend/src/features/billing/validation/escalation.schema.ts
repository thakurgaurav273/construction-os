import { z } from 'zod';
import type { EscalationRule, EscalationRuleInput, PriceIndexSource } from '../escalation-types';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const month = (label: string) => z.string().trim().regex(MONTH, `${label}: use a month like 2026-04`);

export const PRICE_INDEX_SOURCES: { value: PriceIndexSource; label: string }[] = [
  { value: 'WPI', label: 'WPI (Office of the Economic Adviser)' },
  { value: 'CPI_IW', label: 'CPI-IW (Labour Bureau)' },
  { value: 'RBI', label: 'RBI series' },
  { value: 'STATE', label: 'State index' },
  { value: 'OTHER', label: 'Other' },
];

export const priceIndexSeriesSchema = z.object({
  name: z.string().trim().min(1, 'Name the series').max(80),
  source: z.enum(['WPI', 'CPI_IW', 'RBI', 'STATE', 'OTHER']),
  notes: z.string().trim().max(1000),
});
export type PriceIndexSeriesFormValues = z.infer<typeof priceIndexSeriesSchema>;

export const escalationRuleSchema = z.object({
  clauseName: z.string().trim().min(1, 'Name the clause, e.g. Clause 10CC').max(60),
  baseMonth: month('Base month'),
  notes: z.string().trim().max(1000),
  components: z.array(z.object({
    name: z.string().trim().min(1, 'Name the component').max(60),
    sharePercent: z.string().trim().refine((value) => Number(value) > 0 && Number(value) <= 100, 'Between 0 and 100'),
    seriesId: z.string().min(1, 'Choose an index'),
  })).min(1, 'Add at least one component').max(12),
}).superRefine((values, context) => {
  const total = values.components.reduce((sum, component) => sum + (Number(component.sharePercent) || 0), 0);
  if (total > 100.0001) context.addIssue({ code: z.ZodIssueCode.custom, path: ['components'], message: `The shares add up to ${Math.round(total * 100) / 100}%. They can't exceed 100%.` });
  const names = values.components.map((component) => component.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['components'], message: 'Give each component a different name.' });
});
export type EscalationRuleFormValues = z.infer<typeof escalationRuleSchema>;

/** CPWD 10CC's usual split; shares are a starting point to change to the contract's own clause. */
const STARTER_COMPONENTS = [
  { name: 'Cement', sharePercent: '15' },
  { name: 'Steel', sharePercent: '20' },
  { name: 'Labour', sharePercent: '25' },
  { name: 'Other materials', sharePercent: '10' },
];

export function toEscalationRuleFormValues(rule: EscalationRule | null | undefined): EscalationRuleFormValues {
  if (!rule) return { clauseName: 'Clause 10CC', baseMonth: '', notes: '', components: STARTER_COMPONENTS.map((component) => ({ ...component, seriesId: '' })) };
  return {
    clauseName: rule.clauseName,
    baseMonth: rule.baseMonth,
    notes: rule.notes,
    components: rule.components.map((component) => ({ name: component.name, sharePercent: String(component.sharePercent), seriesId: component.seriesId })),
  };
}

export function toEscalationRuleInput(values: EscalationRuleFormValues): EscalationRuleInput {
  return {
    clauseName: values.clauseName,
    baseMonth: values.baseMonth,
    notes: values.notes,
    components: values.components.map((component) => ({ name: component.name, sharePercent: Number(component.sharePercent), seriesId: component.seriesId })),
  };
}

export const escalationPeriodSchema = z.object({
  periodFrom: month('From'),
  periodTo: month('To'),
}).refine((values) => values.periodTo >= values.periodFrom, { path: ['periodTo'], message: 'The period ends before it starts' });
export type EscalationPeriodFormValues = z.infer<typeof escalationPeriodSchema>;
