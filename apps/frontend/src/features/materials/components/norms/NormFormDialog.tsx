'use client';

import React, { useEffect } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useMaterials } from '@/hooks/api/use-materials';
import { useSaveConsumptionNorm } from '@/hooks/api/use-reconciliation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ConsumptionNorm } from '@/features/billing/reconciliation-types';
import { normSchema, toNormFormValues, toNormInput, type NormFormValues } from '../../norms/norm.schema';

interface NormFormDialogProps {
  open: boolean;
  /** Edit this norm; omit to add one. */
  norm?: ConsumptionNorm | null;
  onOpenChange: (open: boolean) => void;
}

export function NormFormDialog({ open, norm, onOpenChange }: NormFormDialogProps): React.ReactElement {
  const save = useSaveConsumptionNorm();
  const { data: materials } = useMaterials({ limit: 100, sort: 'name', order: 'asc' });
  const { register, control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<NormFormValues>({
    resolver: zodResolver(normSchema),
    defaultValues: toNormFormValues(norm),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'components' });
  useEffect(() => { if (open) reset(toNormFormValues(norm)); }, [open, norm, reset]);

  const workUnit = watch('workUnit') || 'unit';
  const components = watch('components');
  const unitOf = (materialId: string): string => materials?.items.find((material) => material.id === materialId)?.unit ?? '';

  async function onSubmit(values: NormFormValues): Promise<void> {
    try {
      await save.mutateAsync({ id: norm?.id, input: toNormInput(values) });
      toast.success(norm ? `${values.name} updated` : `${values.name} added`);
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the norm. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle>{norm ? `Edit ${norm.name}` : 'Add consumption norm'}</DialogTitle>
          <DialogDescription>How much of each material one unit of the work takes, and the wastage allowed on top.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <FormField label="Name" htmlFor="norm-name" error={errors.name?.message}>
              <Input id="norm-name" placeholder="RCC M25 design mix" {...register('name')} />
            </FormField>
            <FormField label="Per" htmlFor="norm-unit" error={errors.workUnit?.message}>
              <Input id="norm-unit" placeholder="cum" {...register('workUnit')} />
            </FormField>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Materials per {workUnit}</p>
            {fields.map((field, index) => {
              const rowErrors = errors.components?.[index];
              const unit = unitOf(components[index]?.materialId ?? '');
              return (
                <div key={field.id} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-2 sm:grid-cols-[1.6fr_1fr_88px_auto] sm:border-0 sm:p-0">
                  <Controller control={control} name={`components.${index}.materialId`} render={({ field: select }) => (
                    <Select value={select.value} onValueChange={select.onChange}>
                      <SelectTrigger aria-label={`Material ${index + 1}`}><SelectValue placeholder="Material" /></SelectTrigger>
                      <SelectContent>
                        {materials?.items.map((material) => <SelectItem key={material.id} value={material.id}>{material.name} ({material.unit})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )} />
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9 sm:order-last" aria-label={`Remove material ${index + 1}`} onClick={() => remove(index)} disabled={fields.length === 1}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <div className="relative">
                    <Input aria-label={`Quantity of material ${index + 1} per ${workUnit}`} inputMode="decimal" placeholder="Qty" className="pr-14 tabular-nums" {...register(`components.${index}.quantityPerUnit`)} />
                    <span className="pointer-events-none absolute right-2 top-1/2 max-w-12 -translate-y-1/2 truncate text-xs text-muted-foreground">{unit}</span>
                  </div>
                  <div className="relative">
                    <Input aria-label={`Wastage allowed on material ${index + 1}`} inputMode="decimal" className="pr-6 tabular-nums" {...register(`components.${index}.wastagePercent`)} />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                  </div>
                  {(rowErrors?.materialId || rowErrors?.quantityPerUnit || rowErrors?.wastagePercent) && (
                    <p className="col-span-full text-xs text-destructive sm:order-last">
                      {rowErrors.materialId?.message ?? rowErrors.quantityPerUnit?.message ?? `Wastage: ${rowErrors.wastagePercent?.message}`}
                    </p>
                  )}
                </div>
              );
            })}
            {errors.components?.root?.message && <p className="text-xs text-destructive">{errors.components.root.message}</p>}
            {errors.components?.message && <p className="text-xs text-destructive">{errors.components.message}</p>}
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => append({ materialId: '', quantityPerUnit: '', wastagePercent: '2' })} disabled={fields.length >= 10}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add material
              </Button>
              <p className="text-right text-xs text-muted-foreground">Quantities are in each material&apos;s stock unit. The last box is wastage %.</p>
            </div>
          </div>

          <FormField label="Notes (optional)" htmlFor="norm-notes" error={errors.notes?.message}>
            <Input id="norm-notes" placeholder="e.g. per the approved mix design" {...register('notes')} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save norm'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
