'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, CheckCircle2, FileSpreadsheet, Printer, RefreshCw, Trash2 } from 'lucide-react';
import { Button, Skeleton } from '@sitepilot/ui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { useCan } from '@/hooks/api/use-access';
import { useEscalationBill, useEscalationBillAction, useExportEscalationBill } from '@/hooks/api/use-escalation';
import { useOrganizationSettings } from '@/hooks/api/use-settings';
import { getApiErrorMessage } from '@/lib/api/errors';
import { EscalationBillDocument } from '@/features/billing/components/escalation/EscalationBillDocument';
import { EscalationBillPhoneSummary } from '@/features/billing/components/escalation/EscalationBillPhoneSummary';
import { EscalationBillStatusBadge } from '@/features/billing/components/escalation/EscalationBillStatusBadge';

const PAGE_STYLE = '@page { size: A4 landscape; margin: 10mm; }';

type PendingAction = 'finalise' | 'delete' | null;

export default function EscalationBillPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const { data: bill, isLoading, isError, refetch } = useEscalationBill(id);
  const { data: organization } = useOrganizationSettings();
  const action = useEscalationBillAction();
  const exportBill = useExportEscalationBill();
  const [pending, setPending] = useState<PendingAction>(null);

  async function recalculate(): Promise<void> {
    try {
      await action.mutateAsync({ id, action: 'recalculate' });
      toast.success('Recalculated with the latest indices and RA bills');
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't recalculate. Try again."));
    }
  }

  async function confirmPending(): Promise<void> {
    if (!bill || !pending) return;
    try {
      await action.mutateAsync({ id, action: pending });
      if (pending === 'delete') {
        toast.success(`${bill.code} deleted`);
        router.push(`/dashboard/billing/contracts/${bill.contract.id}`);
      } else {
        toast.success(`${bill.code} finalised`);
      }
      setPending(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, pending === 'delete' ? "Couldn't delete the bill. Try again." : "Couldn't finalise the bill. Try again."));
    }
  }

  async function download(): Promise<void> {
    try {
      toast.success(`Downloaded ${await exportBill.mutateAsync(id)}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't export the bill. Try again."));
    }
  }

  if (isLoading) {
    return (
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-[560px] w-full rounded-xl" />
      </div>
    );
  }
  if (isError || !bill) {
    return (
      <div className="flex-1 p-4 md:p-8 pt-6">
        <EmptyState
          icon={AlertTriangle}
          title="Unable to load this escalation bill"
          description="It may have been deleted, or the connection dropped."
          action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>}
        />
      </div>
    );
  }

  const isDraft = bill.status === 'DRAFT';
  const canPrepare = can('billing.prepare');

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6 print:p-0">
      <style>{PAGE_STYLE}</style>
      <div className="space-y-3 print:hidden">
        <Link href={`/dashboard/billing/contracts/${bill.contract.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to {bill.contract.code}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <h1 className="whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl">{bill.code}</h1>
            <EscalationBillStatusBadge status={bill.status} />
          </div>
          <div className="flex flex-wrap gap-2">
            {isDraft && canPrepare && (
              <>
                <Button variant="ghost" size="sm" onClick={() => setPending('delete')} aria-label="Delete draft"><Trash2 className="h-4 w-4" /></Button>
                <Button variant="outline" size="sm" onClick={() => { void recalculate(); }} loading={action.isPending && !pending}>
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Recalculate
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => { void download(); }} loading={exportBill.isPending}>
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-1.5 h-3.5 w-3.5" /> Print</Button>
            {isDraft && can('billing.certify') && (
              <Button size="sm" onClick={() => setPending('finalise')}><CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Finalise</Button>
            )}
          </div>
        </div>
        {isDraft && (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            Draft: recalculate after correcting an index or certifying another RA bill in the period. Finalising fixes the figures.
          </p>
        )}
      </div>

      <EscalationBillPhoneSummary bill={bill} />

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        <EscalationBillDocument bill={bill} organizationName={organization?.name ?? ''} logoUrl={organization?.logoUrl ?? null} />
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => { if (!open) setPending(null); }}
        title={pending === 'delete' ? `Delete ${bill.code}?` : `Finalise ${bill.code}?`}
        description={pending === 'delete'
          ? 'Its RA bills become available to the next escalation bill.'
          : 'The figures are recalculated once more and then fixed. Later index changes won’t affect this bill.'}
        confirmLabel={pending === 'delete' ? 'Delete' : 'Finalise'}
        destructive={pending === 'delete'}
        onConfirm={confirmPending}
      />
    </div>
  );
}
