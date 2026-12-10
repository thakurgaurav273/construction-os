'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '@sitepilot/ui';
import { AlertTriangle, FilePlus2, GitPullRequestArrow } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ReviewNoteDialog, type ReviewNoteRequest } from '@/components/shared/ReviewNoteDialog';
import { useContractVariations, useVariationTransition } from '@/hooks/api/use-variations';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ContractDetail } from '../../types';
import type { Variation } from '../../variation-types';
import { formatAmount } from '../../utils/format';
import { ApproveVariationDialog } from './ApproveVariationDialog';
import { VariationFormDialog } from './VariationFormDialog';
import { VariationRow } from './VariationRow';

interface ContractVariationsCardProps {
  contract: ContractDetail;
  canManage: boolean;
}

/** Variation orders on the contract: raised, sent for approval, and approved into the BOQ or rejected. */
export function ContractVariationsCard({ contract, canManage }: ContractVariationsCardProps): React.ReactElement {
  const { data: variations, isLoading, isError, refetch } = useContractVariations(contract.id);
  const transition = useVariationTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Variation | null>(null);
  const [approving, setApproving] = useState<Variation | null>(null);
  const [noteRequest, setNoteRequest] = useState<ReviewNoteRequest | null>(null);
  const canRaise = canManage && contract.status === 'ACTIVE';
  const { pendingCount, pendingValue } = contract.variations;

  function openForm(variation: Variation | null): void {
    setEditing(variation);
    setFormOpen(true);
  }

  async function submit(variation: Variation): Promise<void> {
    try {
      await transition.mutateAsync({ contractId: contract.id, id: variation.id, action: 'submit' });
      toast.success(contract.direction === 'CLIENT' ? `${variation.code} submitted to the client` : `${variation.code} submitted for approval`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't submit the variation. Try again."));
    }
  }

  function reject(variation: Variation): void {
    setNoteRequest({
      title: `Reject ${variation.code}`,
      description: 'The BOQ stays as it is. Say why, so the reason is on record.',
      confirmLabel: 'Reject',
      noteRequired: true,
      destructive: true,
      onConfirm: async (note) => {
        try {
          await transition.mutateAsync({ contractId: contract.id, id: variation.id, action: 'reject', note });
          toast.success(`${variation.code} rejected`);
        } catch (error) {
          toast.error(getApiErrorMessage(error, "Couldn't reject the variation. Try again."));
          throw error;
        }
      },
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Variations</CardTitle>
          <CardDescription>
            {pendingCount > 0
              ? `${pendingCount} awaiting approval · net ${formatAmount(pendingValue)}`
              : 'New items and quantity changes after award. Only approved ones can be billed.'}
          </CardDescription>
        </div>
        {canRaise && contract.items.length > 0 && (variations?.length ?? 0) > 0 && (
          <Button variant="outline" size="sm" onClick={() => openForm(null)}><FilePlus2 className="mr-1 h-3.5 w-3.5" /> Raise Variation</Button>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Unable to load variations"
            description="The connection may have dropped."
            action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>}
          />
        ) : !variations || variations.length === 0 ? (
          <EmptyState
            icon={GitPullRequestArrow}
            title="No variations yet"
            description={contract.items.length === 0
              ? 'Add the BOQ first. Variations add new items to it or change its quantities.'
              : 'Raise one when the work changes after award: a new item, or more or less of a BOQ item.'}
            action={canRaise && contract.items.length > 0 ? <Button onClick={() => openForm(null)}>Raise Variation</Button> : undefined}
          />
        ) : (
          <ul className="divide-y rounded-xl border">
            {variations.map((variation) => (
              <VariationRow
                key={variation.id}
                contract={contract}
                variation={variation}
                canManage={canManage}
                busy={transition.isPending}
                onEdit={openForm}
                onSubmit={submit}
                onApprove={setApproving}
                onReject={reject}
              />
            ))}
          </ul>
        )}
      </CardContent>

      <VariationFormDialog contract={contract} variation={editing} open={formOpen} onOpenChange={setFormOpen} />
      <ApproveVariationDialog contract={contract} variation={approving} onClose={() => setApproving(null)} />
      <ReviewNoteDialog request={noteRequest} onClose={() => setNoteRequest(null)} />
    </Card>
  );
}
