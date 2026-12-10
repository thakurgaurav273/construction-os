'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Textarea,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useVariationTransition } from '@/hooks/api/use-variations';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ContractDetail } from '../../types';
import type { Variation } from '../../variation-types';
import { formatAmount } from '../../utils/format';
import {
  approveVariationSchema, toApproveFormValues, toApproveInput, type ApproveVariationFormValues,
} from '../../validation/variation.schema';

interface ApproveVariationDialogProps {
  contract: ContractDetail;
  variation: Variation | null;
  onClose: () => void;
}

/** Records what was approved, which can differ from what was raised, and adds it to the BOQ. */
export function ApproveVariationDialog({ contract, variation, onClose }: ApproveVariationDialogProps): React.ReactElement {
  const transition = useVariationTransition();
  const kind = variation?.kind ?? 'NEW_ITEM';
  const schema = useMemo(() => approveVariationSchema(kind), [kind]);
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<ApproveVariationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { approvedQuantity: 0, approvedRate: 0, approvalReference: '', note: '' },
  });

  const shownFor = useRef<string | null>(null);
  useEffect(() => {
    if (variation && shownFor.current !== variation.id) reset(toApproveFormValues(variation));
    shownFor.current = variation?.id ?? null;
  }, [variation, reset]);

  const toClient = contract.direction === 'CLIENT';
  const amount = (Number(watch('approvedQuantity')) || 0) * (kind === 'NEW_ITEM' ? Number(watch('approvedRate')) || 0 : variation?.rate ?? 0);

  async function onSubmit(values: ApproveVariationFormValues): Promise<void> {
    if (!variation) return;
    try {
      await transition.mutateAsync({ contractId: contract.id, id: variation.id, action: 'approve', ...toApproveInput(variation, values) });
      toast.success(`${variation.code} approved and added to the BOQ`);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't approve the variation. Try again."));
    }
  }

  return (
    <Dialog open={!!variation} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{toClient ? 'Record client approval' : 'Approve variation'}</DialogTitle>
          <DialogDescription>
            {variation?.code} · item {variation?.itemNo}.{' '}
            {kind === 'NEW_ITEM'
              ? 'The item is added to the BOQ as an extra item.'
              : 'The item\'s BOQ quantity changes; its quantity at award is kept.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <FormField
              label={kind === 'NEW_ITEM' ? `Approved quantity (${variation?.unit ?? ''})` : `Approved change (${variation?.unit ?? ''})`}
              htmlFor="approve-quantity"
              error={errors.approvedQuantity?.message}
            >
              <Input id="approve-quantity" type="number" step="0.001" {...register('approvedQuantity')} />
            </FormField>
            {kind === 'NEW_ITEM' ? (
              <FormField label="Approved rate (₹)" htmlFor="approve-rate" error={errors.approvedRate?.message}>
                <Input id="approve-rate" type="number" step="0.01" min={0} {...register('approvedRate')} />
              </FormField>
            ) : (
              <FormField label="Rate" hint="The item's contract rate">
                <p className="flex h-10 items-center text-sm">{formatAmount(variation?.rate ?? 0)}</p>
              </FormField>
            )}
          </div>
          <FormField label="Approval reference (optional)" htmlFor="approve-reference" error={errors.approvalReference?.message} hint="Letter or email reference">
            <Input id="approve-reference" {...register('approvalReference')} />
          </FormField>
          <FormField label="Note (optional)" htmlFor="approve-note" error={errors.note?.message}>
            <Textarea id="approve-note" rows={2} {...register('note')} />
          </FormField>
          <p className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
            Approved value: <span className="font-semibold">{formatAmount(amount)}</span>
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Approving…' : 'Approve'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
