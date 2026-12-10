'use client';

import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addDays, format } from 'date-fns';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@sitepilot/ui';
import { FormField } from '@/components/shared/FormField';
import { useUpdateTenantPlan, type PlatformTenant } from '@/hooks/api/use-platform';
import { getApiErrorMessage } from '@/lib/api/errors';

/** Matches MAX_TRIAL_DAYS in the backend's plan-limits.ts. */
const MAX_TRIAL_DAYS = 90;

const PLAN_OPTIONS = [
  { value: 'STARTER', label: 'Starter (free)' },
  { value: 'GROWTH', label: 'Growth' },
  { value: 'ENTERPRISE', label: 'Enterprise' },
] as const;

const today = (): string => format(new Date(), 'yyyy-MM-dd');
const lastTrialDay = (): string => format(addDays(new Date(), MAX_TRIAL_DAYS), 'yyyy-MM-dd');

const tenantPlanSchema = z.object({
  plan: z.enum(['STARTER', 'GROWTH', 'ENTERPRISE']),
  /** Starter only; empty means no trial. */
  trialEndsOn: z.string().refine((value) => value === '' || (value >= today() && value <= lastTrialDay()), `Pick a day within the next ${MAX_TRIAL_DAYS} days`),
});

type TenantPlanFormValues = z.infer<typeof tenantPlanSchema>;

function toFormValues(tenant: PlatformTenant | null): TenantPlanFormValues {
  const trialEnd = tenant?.trialEndsAt && new Date(tenant.trialEndsAt) > new Date() ? format(new Date(tenant.trialEndsAt), 'yyyy-MM-dd') : '';
  return { plan: tenant?.plan ?? 'STARTER', trialEndsOn: trialEnd };
}

interface TenantPlanDialogProps {
  tenant: PlatformTenant | null;
  onClose: () => void;
}

/** Change what a tenant is on, or give a Starter tenant (more) Growth trial, until online payments exist. */
export function TenantPlanDialog({ tenant, onClose }: TenantPlanDialogProps): React.ReactElement {
  const update = useUpdateTenantPlan();
  const { register, control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<TenantPlanFormValues>({
    resolver: zodResolver(tenantPlanSchema),
    defaultValues: toFormValues(tenant),
  });
  useEffect(() => { if (tenant) reset(toFormValues(tenant)); }, [tenant, reset]);
  const plan = watch('plan');

  async function onSubmit(values: TenantPlanFormValues): Promise<void> {
    if (!tenant) return;
    const trialEndsAt = values.plan === 'STARTER' && values.trialEndsOn ? new Date(`${values.trialEndsOn}T23:59:59`).toISOString() : null;
    try {
      await update.mutateAsync({ id: tenant.id, plan: values.plan, trialEndsAt });
      toast.success(`${tenant.name} updated`);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't change the plan. Try again."));
    }
  }

  return (
    <Dialog open={!!tenant} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Plan for {tenant?.name}</DialogTitle>
          <DialogDescription>Takes effect straight away. Nothing is deleted on a downgrade; adding more is blocked above the new limits.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Plan" error={errors.plan?.message}>
            <Controller control={control} name="plan" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger aria-label="Plan"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PLAN_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )} />
          </FormField>
          {plan === 'STARTER' && (
            <FormField label="Growth trial until (optional)" htmlFor="trial-ends" error={errors.trialEndsOn?.message} hint="Leave empty for no trial.">
              <Input id="trial-ends" type="date" min={today()} max={lastTrialDay()} {...register('trialEndsOn')} />
            </FormField>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
