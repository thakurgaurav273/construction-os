'use client';

import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useSavePriceIndexSeries } from '@/hooks/api/use-escalation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { PriceIndexSeries } from '../../escalation-types';
import { PRICE_INDEX_SOURCES, priceIndexSeriesSchema, type PriceIndexSeriesFormValues } from '../../validation/escalation.schema';

interface PriceIndexSeriesDialogProps {
  open: boolean;
  /** Edit this series; omit to add one. */
  series?: PriceIndexSeries | null;
  onOpenChange: (open: boolean) => void;
}

const toFormValues = (series?: PriceIndexSeries | null): PriceIndexSeriesFormValues =>
  ({ name: series?.name ?? '', source: series?.source ?? 'WPI', notes: series?.notes ?? '' });

export function PriceIndexSeriesDialog({ open, series, onOpenChange }: PriceIndexSeriesDialogProps): React.ReactElement {
  const save = useSavePriceIndexSeries();
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<PriceIndexSeriesFormValues>({
    resolver: zodResolver(priceIndexSeriesSchema),
    defaultValues: toFormValues(series),
  });
  useEffect(() => { if (open) reset(toFormValues(series)); }, [open, series, reset]);

  async function onSubmit(values: PriceIndexSeriesFormValues): Promise<void> {
    try {
      await save.mutateAsync({ id: series?.id, input: values });
      toast.success(series ? `${values.name} updated` : `${values.name} added`);
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the series. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{series ? `Edit ${series.name}` : 'Add index series'}</DialogTitle>
          <DialogDescription>One index your escalation clauses read, e.g. WPI for cement. You enter its value each month.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Name" htmlFor="series-name" error={errors.name?.message} hint="Excel imports match columns by this name.">
            <Input id="series-name" placeholder="WPI - Cement" {...register('name')} />
          </FormField>
          <FormField label="Source" error={errors.source?.message}>
            <Controller control={control} name="source" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger aria-label="Source"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRICE_INDEX_SOURCES.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )} />
          </FormField>
          <FormField label="Notes (optional)" htmlFor="series-notes" error={errors.notes?.message}>
            <Input id="series-notes" placeholder="Base 2011-12 = 100" {...register('notes')} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
