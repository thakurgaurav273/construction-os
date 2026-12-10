'use client';

import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, cn,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useWarehouses } from '@/hooks/api/use-inventory';
import { useRecordClientMaterial } from '@/hooks/api/use-reconciliation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ClientMaterialMovementType, ClientMaterials } from '../../reconciliation-types';
import { formatQuantity } from '../../utils/format';
import { clientMovementSchema, type ClientMovementFormValues } from './client-material.schema';

const today = (): string => new Date().toLocaleDateString('en-CA');

const TYPES: { value: ClientMaterialMovementType; label: string; description: string }[] = [
  { value: 'RECEIVED', label: 'Received', description: 'Into our store from the client' },
  { value: 'RETURNED', label: 'Returned', description: 'Unused, back to the client' },
];

interface ClientMaterialMovementDialogProps {
  contractId: string;
  projectId: string;
  supplies: ClientMaterials['supplies'];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ClientMaterialMovementDialog({ contractId, projectId, supplies, open, onOpenChange }: ClientMaterialMovementDialogProps): React.ReactElement {
  const record = useRecordClientMaterial();
  const { data: warehouses } = useWarehouses();
  const defaults = (): ClientMovementFormValues => ({
    type: 'RECEIVED', materialId: supplies[0]?.materialId ?? '', warehouseId: '', quantity: '', movedOn: today(), challanNo: '', note: '',
  });
  const { register, control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<ClientMovementFormValues>({
    resolver: zodResolver(clientMovementSchema),
    defaultValues: defaults(),
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog opens
  useEffect(() => { if (open) reset(defaults()); }, [open]);

  const type = watch('type');
  const supply = supplies.find((entry) => entry.materialId === watch('materialId'));
  const projectStores = (warehouses ?? []).filter((warehouse) => !warehouse.projectId || warehouse.projectId === projectId);

  async function onSubmit(values: ClientMovementFormValues): Promise<void> {
    try {
      const movement = await record.mutateAsync({
        contractId,
        projectId,
        input: {
          type: values.type, materialId: values.materialId, warehouseId: values.warehouseId, quantity: Number(values.quantity),
          movedOn: values.movedOn, challanNo: values.challanNo || undefined, note: values.note || undefined,
        },
      });
      toast.success(`${movement.code} recorded`);
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't record it. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Client-supplied material</DialogTitle>
          <DialogDescription>Stock moves through the store you choose, like any other receipt or dispatch.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Controller control={control} name="type" render={({ field }) => (
            <div role="radiogroup" aria-label="Received or returned" className="grid grid-cols-2 gap-2">
              {TYPES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={field.value === option.value}
                  onClick={() => field.onChange(option.value)}
                  className={cn('rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    field.value === option.value ? 'border-primary bg-primary/5' : 'hover:bg-muted/40')}
                >
                  <span className="block text-sm font-medium">{option.label}</span>
                  <span className="block text-xs text-muted-foreground">{option.description}</span>
                </button>
              ))}
            </div>
          )} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Material" error={errors.materialId?.message}
              hint={supply ? `${formatQuantity(supply.received - supply.returnedToClient)} ${supply.unit} received, net` : undefined}>
              <Controller control={control} name="materialId" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger aria-label="Material"><SelectValue placeholder="Material" /></SelectTrigger>
                  <SelectContent>{supplies.map((entry) => <SelectItem key={entry.materialId} value={entry.materialId}>{entry.name}</SelectItem>)}</SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label={type === 'RECEIVED' ? 'Into store' : 'From store'} error={errors.warehouseId?.message}>
              <Controller control={control} name="warehouseId" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger aria-label="Store"><SelectValue placeholder="Store" /></SelectTrigger>
                  <SelectContent>{projectStores.map((warehouse) => <SelectItem key={warehouse.id} value={warehouse.id}>{warehouse.name}</SelectItem>)}</SelectContent>
                </Select>
              )} />
            </FormField>
            <FormField label={`Quantity${supply ? ` (${supply.unit})` : ''}`} htmlFor="cm-quantity" error={errors.quantity?.message}>
              <Input id="cm-quantity" inputMode="decimal" className="tabular-nums" {...register('quantity')} />
            </FormField>
            <FormField label="Date" htmlFor="cm-date" error={errors.movedOn?.message}>
              <Input id="cm-date" type="date" max={today()} {...register('movedOn')} />
            </FormField>
          </div>
          <FormField label="Challan or gate pass no. (optional)" htmlFor="cm-challan" error={errors.challanNo?.message}>
            <Input id="cm-challan" {...register('challanNo')} />
          </FormField>
          <FormField label="Note (optional)" htmlFor="cm-note" error={errors.note?.message}>
            <Input id="cm-note" {...register('note')} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Recording…' : type === 'RECEIVED' ? 'Record receipt' : 'Record return'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
