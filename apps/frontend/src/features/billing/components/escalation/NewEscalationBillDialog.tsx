'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useCreateEscalationBill } from '@/hooks/api/use-escalation';
import { getApiErrorMessage } from '@/lib/api/errors';
import { escalationPeriodSchema, type EscalationPeriodFormValues } from '../../validation/escalation.schema';

interface NewEscalationBillDialogProps {
  contractId: string;
  /** The month after the last escalation bill, so periods follow on. */
  suggestedFrom: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewEscalationBillDialog({ contractId, suggestedFrom, open, onOpenChange }: NewEscalationBillDialogProps): React.ReactElement {
  const router = useRouter();
  const create = useCreateEscalationBill();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EscalationPeriodFormValues>({
    resolver: zodResolver(escalationPeriodSchema),
    defaultValues: { periodFrom: suggestedFrom, periodTo: suggestedFrom },
  });
  useEffect(() => {
    if (!open) return;
    reset({ periodFrom: suggestedFrom, periodTo: suggestedFrom });
    setServerError(null);
  }, [open, suggestedFrom, reset]);

  async function onSubmit(values: EscalationPeriodFormValues): Promise<void> {
    setServerError(null);
    try {
      const bill = await create.mutateAsync({ contractId, ...values });
      toast.success(`${bill.code} prepared as a draft`);
      onOpenChange(false);
      router.push(`/dashboard/billing/escalation-bills/${bill.id}`);
    } catch (error) {
      // Missing indices and empty periods are explained by the API; keep the reason on screen to act on.
      setServerError(getApiErrorMessage(error, "Couldn't prepare the escalation bill. Try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>New escalation bill</DialogTitle>
          <DialogDescription>Worked out from the certified RA bills whose period ends in these months.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="From" htmlFor="esc-from" error={errors.periodFrom?.message}>
              <Input id="esc-from" type="month" {...register('periodFrom')} />
            </FormField>
            <FormField label="To" htmlFor="esc-to" error={errors.periodTo?.message}>
              <Input id="esc-to" type="month" {...register('periodTo')} />
            </FormField>
          </div>
          {serverError && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Working it out…' : 'Prepare draft'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
