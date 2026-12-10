'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, FileSpreadsheet, Printer, Scale } from 'lucide-react';
import { Button, Input, Label, Skeleton } from '@sitepilot/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { useCan } from '@/hooks/api/use-access';
import { useExportReconciliation, useMaterialReconciliation } from '@/hooks/api/use-reconciliation';
import { useOrganizationSettings } from '@/hooks/api/use-settings';
import { getApiErrorMessage } from '@/lib/api/errors';
import { ClientSuppliedCard } from '@/features/billing/components/reconciliation/ClientSuppliedCard';
import { ItemNormsCard } from '@/features/billing/components/reconciliation/ItemNormsCard';
import { ReconciliationDocument } from '@/features/billing/components/reconciliation/ReconciliationDocument';
import { ReconciliationPhoneSummary } from '@/features/billing/components/reconciliation/ReconciliationPhoneSummary';

const PAGE_STYLE = '@page { size: A4 landscape; margin: 10mm; }';

export default function MaterialReconciliationPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const can = useCan();
  const [asOf, setAsOf] = useState('');
  const { data: statement, isLoading, isError, refetch } = useMaterialReconciliation(id, asOf || null);
  const { data: organization } = useOrganizationSettings();
  const exportStatement = useExportReconciliation();

  async function download(): Promise<void> {
    try {
      toast.success(`Downloaded ${await exportStatement.mutateAsync({ contractId: id, asOf: asOf || null })}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't export the statement. Try again."));
    }
  }

  if (isLoading && !statement) {
    return (
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[480px] w-full rounded-xl" />
      </div>
    );
  }
  if (isError || !statement) {
    return (
      <div className="flex-1 p-4 md:p-8 pt-6">
        <EmptyState
          icon={AlertTriangle}
          title="Unable to load the reconciliation"
          description="The contract may have been removed, or the connection dropped."
          action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>}
        />
      </div>
    );
  }

  const hasMaterials = statement.materials.length > 0;

  return (
    <div className="flex-1 space-y-4 sm:space-y-6 p-4 md:p-8 pt-6 print:space-y-0 print:p-0">
      <style>{PAGE_STYLE}</style>
      <div className="space-y-3 print:hidden">
        <Link href={`/dashboard/billing/contracts/${id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to {statement.contract.code}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Material reconciliation</h1>
            <p className="text-sm text-muted-foreground">{statement.contract.code} · {statement.contract.title}</p>
          </div>
          {hasMaterials && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="as-of" className="text-xs text-muted-foreground">As at</Label>
                <div className="flex gap-1">
                  <Input id="as-of" type="date" value={asOf} onChange={(event) => setAsOf(event.target.value)} className="h-9 w-40" />
                  {asOf && <Button variant="ghost" size="sm" className="h-9" onClick={() => setAsOf('')}>To date</Button>}
                </div>
              </div>
              <Button variant="outline" size="sm" className="h-9" onClick={() => { void download(); }} loading={exportStatement.isPending}>
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Excel
              </Button>
              <Button variant="outline" size="sm" className="h-9" onClick={() => window.print()}><Printer className="mr-1.5 h-3.5 w-3.5" /> Print</Button>
            </div>
          )}
        </div>
      </div>

      {hasMaterials ? (
        <>
          <ReconciliationPhoneSummary statement={statement} />
          <div className="overflow-x-auto rounded-xl border bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
            <ReconciliationDocument statement={statement} organizationName={organization?.name ?? ''} logoUrl={organization?.logoUrl ?? null} />
          </div>
        </>
      ) : (
        <div className="print:hidden">
          <EmptyState
            icon={Scale}
            title="No norms on this contract's BOQ yet"
            description="Choose a consumption norm for each item that uses cement, steel or other tracked material. The statement appears as soon as one is set."
          />
        </div>
      )}

      <div className="space-y-4 sm:space-y-6 print:hidden">
        <ItemNormsCard contractId={id} items={statement.items} canManage={can('contract.manage')} />
        {statement.contract.direction === 'CLIENT' && (
          <ClientSuppliedCard contractId={id} projectId={statement.project.id} canManage={can('contract.manage')} canRecord={can('material.issue')} />
        )}
      </div>
    </div>
  );
}
