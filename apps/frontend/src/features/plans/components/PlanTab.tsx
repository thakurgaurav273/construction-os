'use client';

import React from 'react';
import { AlertTriangle, Check, Clock } from 'lucide-react';
import {
  Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Progress, Skeleton, cn,
} from '@sitepilot/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { type PlanResource, usePlan } from '@/hooks/api/use-plan';
import { PLANS, SITE } from '@/features/marketing/site';

const RESOURCES: { key: PlanResource; label: string; hint?: string }[] = [
  { key: 'projects', label: 'Active projects', hint: 'Planning, active and on hold. Completed and archived ones are free.' },
  { key: 'members', label: 'Team members', hint: 'Includes pending invitations.' },
  { key: 'warehouses', label: 'Warehouses and stores' },
];

const formatDay = (value: string): string => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/** What the workspace is on, how much of it is used, and how to move up. Visible to every member. */
export function PlanTab(): React.ReactElement {
  const { data: plan, isLoading, isError, refetch } = usePlan();
  const upgradeHref = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent('Upgrade our SitePilot plan')}`;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (isError || !plan) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load your plan"
        description="The connection may have dropped."
        action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {plan.planName} plan
              {plan.onTrial && <Badge variant="info" className="gap-1"><Clock className="h-3 w-3" /> Trial</Badge>}
            </CardTitle>
            <CardDescription>
              {plan.onTrial && plan.trialEndsAt
                ? `Growth trial: ${plan.trialDaysLeft} ${plan.trialDaysLeft === 1 ? 'day' : 'days'} left, until ${formatDay(plan.trialEndsAt)}. After that you move to Starter. Nothing is deleted; adding more is blocked above its limits.`
                : 'What your workspace includes and how much of it is in use.'}
            </CardDescription>
          </div>
          {plan.effectivePlan !== 'ENTERPRISE' && (
            <Button asChild className="shrink-0"><a href={upgradeHref}>Upgrade</a></Button>
          )}
        </CardHeader>
        <CardContent className="space-y-5">
          {RESOURCES.map(({ key, label, hint }) => {
            const { used, limit } = plan.usage[key];
            const full = limit !== null && used >= limit;
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">{label}</span>
                  <span className={cn('tabular-nums', full ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                    {limit === null ? `${used} · Unlimited` : `${used} of ${limit}`}
                  </span>
                </div>
                {limit !== null && (
                  <Progress value={Math.min(100, (used / Math.max(limit, 1)) * 100)} aria-label={`${label}: ${used} of ${limit}`} className="h-1.5" />
                )}
                {(full || hint) && (
                  <p className={cn('text-xs', full ? 'text-destructive' : 'text-muted-foreground')}>
                    {full ? 'Limit reached. Upgrade to add more.' : hint}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plans</CardTitle>
          <CardDescription>Online payment is not available yet. Email us to change your plan.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {PLANS.map((option) => {
            const current = option.name === plan.planName;
            return (
              <div key={option.name} className={cn('rounded-xl border p-4', current && 'border-primary bg-primary/5')}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{option.name}</p>
                  {current && <Badge variant="secondary">Current</Badge>}
                </div>
                <p className="mt-1 text-sm">
                  <span className="font-medium">{option.price}</span> <span className="text-muted-foreground">{option.cadence}</span>
                </p>
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {option.limits.map((line) => (
                    <li key={line} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> {line}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
