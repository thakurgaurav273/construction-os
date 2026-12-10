import React from 'react';
import { Badge, Button, type BadgeProps } from '@sitepilot/ui';
import { CheckCircle2, Clock, FileEdit, Pencil, Send, XCircle } from 'lucide-react';
import { RATE_BASIS_OPTIONS, VARIATION_STATUS_LABELS } from '../../constants';
import type { ContractDetail } from '../../types';
import type { Variation, VariationStatus } from '../../variation-types';
import { formatAmount, formatQuantity } from '../../utils/format';
import { VariationAttachments } from './VariationAttachments';

const STATUS_META: Record<VariationStatus, { variant: NonNullable<BadgeProps['variant']>; icon: React.ComponentType<{ className?: string }> }> = {
  RAISED: { variant: 'secondary', icon: FileEdit },
  SUBMITTED: { variant: 'warning', icon: Clock },
  APPROVED: { variant: 'success', icon: CheckCircle2 },
  REJECTED: { variant: 'outline', icon: XCircle },
};

const formatDay = (value: string): string => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

function signed(quantity: number): string {
  return `${quantity > 0 ? '+' : ''}${formatQuantity(quantity)}`;
}

export interface VariationRowActions {
  onEdit: (variation: Variation) => void;
  onSubmit: (variation: Variation) => void;
  onApprove: (variation: Variation) => void;
  onReject: (variation: Variation) => void;
}

interface VariationRowProps extends VariationRowActions {
  contract: ContractDetail;
  variation: Variation;
  canManage: boolean;
  busy: boolean;
}

export function VariationRow({ contract, variation, canManage, busy, onEdit, onSubmit, onApprove, onReject }: VariationRowProps): React.ReactElement {
  const { variant, icon: StatusIcon } = STATUS_META[variation.status];
  const approved = variation.status === 'APPROVED';
  const quantity = approved ? variation.approvedQuantity ?? variation.quantity : variation.quantity;
  const rate = approved ? variation.approvedRate ?? variation.rate : variation.rate;
  const amount = approved ? variation.approvedAmount ?? variation.amount : variation.amount;
  const changedOnApproval = approved && (variation.approvedQuantity !== variation.quantity || variation.approvedRate !== variation.rate);
  const rateBasis = RATE_BASIS_OPTIONS.find((option) => option.value === variation.rateBasis)?.label;
  const decider = variation.decidedBy?.name ?? 'Someone';

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{variation.code}</span>
            <Badge variant={variant} className="gap-1 whitespace-nowrap"><StatusIcon className="h-3 w-3" /> {VARIATION_STATUS_LABELS[variation.status]}</Badge>
            <Badge variant="outline">{variation.kind === 'NEW_ITEM' ? 'New item' : 'Quantity change'}</Badge>
          </div>
          <p className="text-sm">
            <span className="font-medium">{variation.itemNo}</span>
            {variation.rateCode && <span className="text-muted-foreground"> ({variation.rateCode})</span>} · <span className="line-clamp-2 inline">{variation.description}</span>
          </p>
          <p className="text-xs text-muted-foreground">{variation.reason}</p>
        </div>
        <div className="shrink-0 text-sm sm:text-right">
          <p>
            {variation.kind === 'NEW_ITEM' ? formatQuantity(quantity) : signed(quantity)} {variation.unit} × {formatAmount(rate)}
          </p>
          <p className={amount < 0 ? 'font-semibold text-destructive' : 'font-semibold'}>{formatAmount(amount)}</p>
          {rateBasis && <p className="text-xs text-muted-foreground">Rate basis: {rateBasis}</p>}
          {changedOnApproval && (
            <p className="text-xs text-muted-foreground">Raised as {variation.kind === 'NEW_ITEM' ? formatQuantity(variation.quantity) : signed(variation.quantity)} × {formatAmount(variation.rate)}</p>
          )}
        </div>
      </div>

      {variation.decidedAt && (
        <p className="text-xs text-muted-foreground">
          {approved ? 'Approved' : 'Rejected'} by {decider} on {formatDay(variation.decidedAt)}
          {variation.approvalReference && ` · Ref ${variation.approvalReference}`}
          {variation.decisionNote && ` · ${variation.decisionNote}`}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <VariationAttachments contract={contract} variation={variation} canEdit={canManage && contract.status === 'ACTIVE'} />
        {canManage && contract.status === 'ACTIVE' && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {variation.status === 'RAISED' && (
              <>
                <Button variant="ghost" size="sm" onClick={() => onEdit(variation)}><Pencil className="mr-1 h-3.5 w-3.5" /> Edit</Button>
                <Button size="sm" onClick={() => onSubmit(variation)} disabled={busy}>
                  <Send className="mr-1 h-3.5 w-3.5" /> {contract.direction === 'CLIENT' ? 'Submit to Client' : 'Submit'}
                </Button>
              </>
            )}
            {variation.status === 'SUBMITTED' && (
              <>
                <Button variant="outline" size="sm" onClick={() => onReject(variation)}>Reject</Button>
                <Button size="sm" onClick={() => onApprove(variation)}>Approve</Button>
              </>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
