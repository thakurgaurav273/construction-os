'use client';

import React, { useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@sitepilot/ui';
import { Download, Paperclip, X } from 'lucide-react';
import { useDocumentDownloadUrl } from '@/hooks/api/use-documents';
import { useRemoveVariationAttachment, useUploadVariationAttachment } from '@/hooks/api/use-variations';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ContractDetail } from '../../types';
import type { Variation } from '../../variation-types';

const ACCEPTED_FILES = 'image/*,application/pdf,.xlsx,.xls,.docx,.doc';
const MAX_FILE_BYTES = 20 * 1024 * 1024;

interface VariationAttachmentsProps {
  contract: ContractDetail;
  variation: Variation;
  canEdit: boolean;
}

/** The instruction letter, drawings, site photos and rate analysis behind a variation. */
export function VariationAttachments({ contract, variation, canEdit }: VariationAttachmentsProps): React.ReactElement | null {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadVariationAttachment();
  const remove = useRemoveVariationAttachment();
  const download = useDocumentDownloadUrl(contract.project.id);
  const decided = variation.status === 'APPROVED' || variation.status === 'REJECTED';

  async function onFileChosen(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      toast.error('Files can be up to 20 MB.');
      return;
    }
    try {
      await upload.mutateAsync({ contractId: contract.id, id: variation.id, file });
      toast.success(`${file.name} attached to ${variation.code}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't attach the file. Try again."));
    }
  }

  async function openAttachment(documentId: string): Promise<void> {
    try {
      const { url } = await download.mutateAsync(documentId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't open the file. Try again."));
    }
  }

  async function removeAttachment(documentId: string, name: string): Promise<void> {
    try {
      await remove.mutateAsync({ contractId: contract.id, id: variation.id, documentId });
      toast.success(`${name} removed`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't remove the file. Try again."));
    }
  }

  if (variation.attachments.length === 0 && !canEdit) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {variation.attachments.map((attachment) => (
        <span key={attachment.id} className="inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-1 text-xs">
          <button
            type="button"
            onClick={() => openAttachment(attachment.id)}
            className="inline-flex min-w-0 items-center gap-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Open ${attachment.name}`}
          >
            <Download className="h-3 w-3 shrink-0" /> <span className="truncate">{attachment.name}</span>
          </button>
          {canEdit && !decided && (
            <button
              type="button"
              onClick={() => removeAttachment(attachment.id, attachment.name)}
              disabled={remove.isPending}
              className="rounded text-muted-foreground hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Remove ${attachment.name}`}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </span>
      ))}
      {canEdit && (
        <>
          <input ref={inputRef} type="file" accept={ACCEPTED_FILES} className="hidden" onChange={onFileChosen} aria-label={`Attach a file to ${variation.code}`} />
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
            <Paperclip className="mr-1 h-3 w-3" /> {upload.isPending ? 'Attaching…' : 'Attach'}
          </Button>
        </>
      )}
    </div>
  );
}
