'use client';

import React, { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea, cn,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useRaiseVariation, useUpdateVariation } from '@/hooks/api/use-variations';
import { getApiErrorMessage } from '@/lib/api/errors';
import { RATE_BASIS_OPTIONS } from '../../constants';
import type { ContractDetail } from '../../types';
import type { Variation, VariationKind } from '../../variation-types';
import { formatAmount, formatQuantity } from '../../utils/format';
import {
  toVariationChanges, toVariationFormValues, toVariationInput, variationSchema, type VariationFormValues,
} from '../../validation/variation.schema';

const KIND_OPTIONS: { value: VariationKind; label: string; description: string }[] = [
  { value: 'NEW_ITEM', label: 'New item', description: 'Work not in the BOQ, at a new rate.' },
  { value: 'QUANTITY_CHANGE', label: 'Quantity change', description: 'More or less of a BOQ item, at its contract rate.' },
];

interface VariationFormDialogProps {
  contract: ContractDetail;
  /** Edit this raised variation; omit to raise a new one. */
  variation?: Variation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VariationFormDialog({ contract, variation, open, onOpenChange }: VariationFormDialogProps): React.ReactElement {
  const raise = useRaiseVariation();
  const update = useUpdateVariation();
  const { register, control, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<VariationFormValues>({
    resolver: zodResolver(variationSchema),
    defaultValues: toVariationFormValues(variation),
  });

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) reset(toVariationFormValues(variation));
    wasOpen.current = open;
  }, [open, variation, reset]);

  const kind = watch('kind');
  const item = contract.items.find((candidate) => candidate.id === watch('contractItemId'));
  const quantity = Number(watch('quantity')) || 0;
  const rate = kind === 'QUANTITY_CHANGE' ? item?.rate ?? 0 : Number(watch('rate')) || 0;

  async function onSubmit(values: VariationFormValues): Promise<void> {
    try {
      if (variation) {
        await update.mutateAsync({ contractId: contract.id, id: variation.id, input: toVariationChanges(values) });
        toast.success(`${variation.code} updated`);
      } else {
        const created = await raise.mutateAsync({ contractId: contract.id, input: toVariationInput(values) });
        toast.success(`${created.code} raised. Submit it once the documents are attached.`);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the variation. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{variation ? `Edit ${variation.code}` : 'Raise a variation'}</DialogTitle>
          <DialogDescription>
            It joins the BOQ only once {contract.direction === 'CLIENT' ? 'the client approves it' : 'it is approved'}, so only approved work can be billed.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div role="radiogroup" aria-label="Kind of variation" className="grid grid-cols-2 gap-2">
            {KIND_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={kind === option.value}
                disabled={!!variation}
                onClick={() => setValue('kind', option.value)}
                className={cn(
                  'rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
                  kind === option.value ? 'border-primary bg-primary/5' : 'hover:bg-muted/50 disabled:opacity-50',
                )}
              >
                <p className="text-sm font-medium">{option.label}</p>
                <p className="text-xs text-muted-foreground">{option.description}</p>
              </button>
            ))}
          </div>

          {kind === 'QUANTITY_CHANGE' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
              <FormField
                label="BOQ item"
                error={errors.contractItemId?.message}
                hint={item ? `Now ${formatQuantity(item.quantity)} ${item.unit} at ${formatAmount(item.rate)}` : undefined}
              >
                <Controller control={control} name="contractItemId" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="BOQ item"><SelectValue placeholder="Select the item" /></SelectTrigger>
                    <SelectContent>
                      {contract.items.map((option) => (
                        <SelectItem key={option.id} value={option.id}>{option.itemNo} · {option.description.slice(0, 60)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )} />
              </FormField>
              <FormField label={`Change${item ? ` (${item.unit})` : ''}`} htmlFor="variation-quantity" error={errors.quantity?.message} hint="Negative for an omission">
                <Input id="variation-quantity" type="number" step="0.001" {...register('quantity')} />
              </FormField>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <FormField label="Item no." htmlFor="variation-item-no" error={errors.itemNo?.message}>
                <Input id="variation-item-no" placeholder="EI-1" {...register('itemNo')} />
              </FormField>
              <FormField label="Rate code (optional)" htmlFor="variation-rate-code" error={errors.rateCode?.message} className="sm:col-span-2">
                <Input id="variation-rate-code" placeholder="NS-1.1" {...register('rateCode')} />
              </FormField>
              <FormField label="Unit" htmlFor="variation-unit" error={errors.unit?.message}>
                <Input id="variation-unit" placeholder="Cum" {...register('unit')} />
              </FormField>
              <FormField label="Description" htmlFor="variation-description" error={errors.description?.message} className="col-span-2 sm:col-span-4">
                <Textarea id="variation-description" rows={2} {...register('description')} />
              </FormField>
              <FormField label="Quantity" htmlFor="variation-quantity" error={errors.quantity?.message}>
                <Input id="variation-quantity" type="number" step="0.001" min={0} {...register('quantity')} />
              </FormField>
              <FormField label="Rate (₹)" htmlFor="variation-rate" error={errors.rate?.message}>
                <Input id="variation-rate" type="number" step="0.01" min={0} {...register('rate')} />
              </FormField>
              <FormField label="Rate basis" error={errors.rateBasis?.message} className="col-span-2">
                <Controller control={control} name="rateBasis" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Rate basis"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RATE_BASIS_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )} />
              </FormField>
            </div>
          )}

          <FormField label="Reason" htmlFor="variation-reason" error={errors.reason?.message} hint="e.g. client instruction, revised drawing or site condition">
            <Textarea id="variation-reason" rows={2} {...register('reason')} />
          </FormField>

          <p className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
            Value: <span className="font-semibold">{formatAmount(quantity * rate)}</span>
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : variation ? 'Save' : 'Raise Variation'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
