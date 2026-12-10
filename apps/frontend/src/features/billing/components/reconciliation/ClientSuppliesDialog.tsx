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
import { useMaterials } from '@/hooks/api/use-materials';
import { useSaveClientMaterials } from '@/hooks/api/use-reconciliation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ClientMaterials } from '../../reconciliation-types';
import { clientSuppliesSchema, type ClientSuppliesFormValues } from './client-material.schema';

interface ClientSuppliesDialogProps {
  contractId: string;
  supplies: ClientMaterials['supplies'];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const toFormValues = (supplies: ClientMaterials['supplies']): ClientSuppliesFormValues => ({
  materials: supplies.length > 0
    ? supplies.map((supply) => ({ materialId: supply.materialId, issueRate: String(supply.issueRate), penalRate: String(supply.penalRate) }))
    : [{ materialId: '', issueRate: '', penalRate: '' }],
});

/** Which materials the client supplies on the contract, at what issue rate, and the penal rate for excess wastage. */
export function ClientSuppliesDialog({ contractId, supplies, open, onOpenChange }: ClientSuppliesDialogProps): React.ReactElement {
  const save = useSaveClientMaterials();
  const { data: materials } = useMaterials({ limit: 100, sort: 'name', order: 'asc' });
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ClientSuppliesFormValues>({
    resolver: zodResolver(clientSuppliesSchema),
    defaultValues: toFormValues(supplies),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'materials' });
  useEffect(() => { if (open) reset(toFormValues(supplies)); }, [open, supplies, reset]);
  const received = (materialId: string): boolean => supplies.some((supply) => supply.materialId === materialId && supply.received > 0);

  async function onSubmit(values: ClientSuppliesFormValues): Promise<void> {
    try {
      await save.mutateAsync({
        contractId,
        materials: values.materials.map((entry) => ({ materialId: entry.materialId, issueRate: Number(entry.issueRate), penalRate: Number(entry.penalRate) })),
      });
      toast.success('Client-supplied materials saved');
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the list. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Client-supplied materials</DialogTitle>
          <DialogDescription>
            The issue rate is what the client recovers for material used, and the value it is stocked at. The penal rate applies to consumption beyond the allowed wastage.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
          <div className="hidden grid-cols-[1.6fr_1fr_1fr_auto] gap-2 text-xs text-muted-foreground sm:grid">
            <span>Material</span><span>Issue rate (₹)</span><span>Penal rate (₹)</span><span className="w-9" />
          </div>
          {fields.map((field, index) => {
            const rowErrors = errors.materials?.[index];
            const locked = received(field.materialId);
            return (
              <div key={field.id} className="grid grid-cols-2 gap-2 rounded-lg border p-2 sm:grid-cols-[1.6fr_1fr_1fr_auto] sm:border-0 sm:p-0">
                <div className="col-span-2 sm:col-span-1">
                  <Controller control={control} name={`materials.${index}.materialId`} render={({ field: select }) => (
                    <Select value={select.value} onValueChange={select.onChange} disabled={locked}>
                      <SelectTrigger aria-label={`Material ${index + 1}`}><SelectValue placeholder="Material" /></SelectTrigger>
                      <SelectContent>
                        {materials?.items.map((material) => <SelectItem key={material.id} value={material.id}>{material.name} ({material.unit})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )} />
                </div>
                <Input aria-label={`Issue rate for material ${index + 1}`} inputMode="decimal" placeholder="Issue rate" className="tabular-nums" {...register(`materials.${index}.issueRate`)} />
                <Input aria-label={`Penal rate for material ${index + 1}`} inputMode="decimal" placeholder="Penal rate" className="tabular-nums" {...register(`materials.${index}.penalRate`)} />
                <Button
                  type="button" variant="ghost" size="icon" className="col-span-2 h-9 w-full sm:col-span-1 sm:w-9"
                  aria-label={locked ? 'Already received, so it stays' : `Remove material ${index + 1}`} onClick={() => remove(index)} disabled={locked}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                {(rowErrors?.materialId || rowErrors?.issueRate || rowErrors?.penalRate) && (
                  <p className="col-span-full text-xs text-destructive">{rowErrors.materialId?.message ?? rowErrors.issueRate?.message ?? rowErrors.penalRate?.message}</p>
                )}
              </div>
            );
          })}
          {errors.materials?.root?.message && <p className="text-xs text-destructive">{errors.materials.root.message}</p>}
          <Button type="button" variant="outline" size="sm" onClick={() => append({ materialId: '', issueRate: '', penalRate: '' })} disabled={fields.length >= 20}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Add material
          </Button>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
