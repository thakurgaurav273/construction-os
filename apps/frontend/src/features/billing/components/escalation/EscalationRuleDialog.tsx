'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useSaveEscalationRule } from '@/hooks/api/use-escalation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { EscalationRule, PriceIndexSeries } from '../../escalation-types';
import {
  escalationRuleSchema, toEscalationRuleFormValues, toEscalationRuleInput, type EscalationRuleFormValues,
} from '../../validation/escalation.schema';

interface EscalationRuleDialogProps {
  contractId: string;
  rule: EscalationRule | null;
  series: PriceIndexSeries[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The clause as written in the contract: base month and each component's share and index. */
export function EscalationRuleDialog({ contractId, rule, series, open, onOpenChange }: EscalationRuleDialogProps): React.ReactElement {
  const save = useSaveEscalationRule();
  const { register, control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<EscalationRuleFormValues>({
    resolver: zodResolver(escalationRuleSchema),
    defaultValues: toEscalationRuleFormValues(rule),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'components' });
  useEffect(() => { if (open) reset(toEscalationRuleFormValues(rule)); }, [open, rule, reset]);

  const components = watch('components');
  const totalShare = Math.round(components.reduce((sum, component) => sum + (Number(component.sharePercent) || 0), 0) * 100) / 100;

  async function onSubmit(values: EscalationRuleFormValues): Promise<void> {
    try {
      await save.mutateAsync({ contractId, input: toEscalationRuleInput(values) });
      toast.success('Escalation clause saved');
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the clause. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{rule ? 'Edit escalation clause' : 'Set up escalation clause'}</DialogTitle>
          <DialogDescription>
            Each component escalates its share of the work value by the change in its index since the base month. The rest is fixed.
          </DialogDescription>
        </DialogHeader>
        {series.length === 0 ? (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">Add the price indices first. Components are tied to them.</p>
            <Button asChild><Link href="/dashboard/billing?tab=indices">Go to price indices</Link></Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Clause" htmlFor="clause-name" error={errors.clauseName?.message}>
                <Input id="clause-name" placeholder="Clause 10CC" {...register('clauseName')} />
              </FormField>
              <FormField label="Base month" htmlFor="base-month" error={errors.baseMonth?.message} hint="Usually the month before tenders were due.">
                <Input id="base-month" type="month" {...register('baseMonth')} />
              </FormField>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-medium">Components</p>
                <p className={totalShare > 100 ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'}>
                  {totalShare}% escalates · {Math.max(0, Math.round((100 - totalShare) * 100) / 100)}% fixed
                </p>
              </div>
              {fields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-[1fr_76px_auto] gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_88px_1.3fr_auto] sm:border-0 sm:p-0">
                  <Input aria-label={`Component ${index + 1} name`} placeholder="Cement" {...register(`components.${index}.name`)} />
                  <div className="relative">
                    <Input aria-label={`Component ${index + 1} share`} inputMode="decimal" className="pr-6 tabular-nums" {...register(`components.${index}.sharePercent`)} />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9 sm:order-last" aria-label={`Remove component ${index + 1}`} onClick={() => remove(index)} disabled={fields.length === 1}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Controller control={control} name={`components.${index}.seriesId`} render={({ field: select }) => (
                    <Select value={select.value} onValueChange={select.onChange}>
                      <SelectTrigger aria-label={`Component ${index + 1} index`} className="col-span-3 sm:col-span-1"><SelectValue placeholder="Index" /></SelectTrigger>
                      <SelectContent>
                        {series.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )} />
                  {(errors.components?.[index]?.name || errors.components?.[index]?.sharePercent || errors.components?.[index]?.seriesId) && (
                    <p className="col-span-full text-xs text-destructive">
                      {errors.components?.[index]?.name?.message ?? errors.components?.[index]?.sharePercent?.message ?? errors.components?.[index]?.seriesId?.message}
                    </p>
                  )}
                </div>
              ))}
              {errors.components?.root?.message && <p className="text-xs text-destructive">{errors.components.root.message}</p>}
              {errors.components?.message && <p className="text-xs text-destructive">{errors.components.message}</p>}
              <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', sharePercent: '', seriesId: '' })} disabled={fields.length >= 12}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add component
              </Button>
            </div>

            <FormField label="Notes (optional)" htmlFor="rule-notes" error={errors.notes?.message}>
              <Input id="rule-notes" placeholder="e.g. clause reference in the agreement" {...register('notes')} />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save clause'}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
