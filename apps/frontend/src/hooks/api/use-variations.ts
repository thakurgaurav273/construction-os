import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { useBillingMutation } from '@/hooks/api/use-billing';
import type { ApproveVariationInput, Variation, VariationInput } from '@/features/billing/variation-types';

function unwrap<T>(res: { data: { data?: T } & T }): T {
  return res.data.data ?? res.data;
}

const variationsPath = (contractId: string): string => `/contracts/${contractId}/variations`;

/** Kept under the billing namespace, so approving one refreshes the contract's BOQ and value too. */
export function useContractVariations(contractId: string) {
  return useQuery<Variation[]>({
    queryKey: ['billing', 'variations', contractId],
    queryFn: async () => unwrap(await apiClient.get(variationsPath(contractId))),
    enabled: !!contractId,
  });
}

export function useRaiseVariation() {
  return useBillingMutation(async ({ contractId, input }: { contractId: string; input: VariationInput }): Promise<Variation> =>
    unwrap(await apiClient.post(variationsPath(contractId), input)));
}

export function useUpdateVariation() {
  return useBillingMutation(async ({ contractId, id, input }: { contractId: string; id: string; input: Omit<VariationInput, 'kind'> }): Promise<Variation> =>
    unwrap(await apiClient.patch(`${variationsPath(contractId)}/${id}`, input)));
}

export type VariationAction =
  | { action: 'submit' }
  | ({ action: 'approve' } & ApproveVariationInput)
  | { action: 'reject'; note: string };

export function useVariationTransition() {
  return useBillingMutation(async ({ contractId, id, ...body }: VariationAction & { contractId: string; id: string }): Promise<Variation> => {
    const { action, ...payload } = body;
    return unwrap(await apiClient.post(`${variationsPath(contractId)}/${id}/${action}`, payload));
  });
}

export function useUploadVariationAttachment() {
  return useBillingMutation(async ({ contractId, id, file }: { contractId: string; id: string; file: File }): Promise<Variation> => {
    const formData = new FormData();
    formData.append('file', file);
    return unwrap(await apiClient.post(`${variationsPath(contractId)}/${id}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }));
  });
}

export function useRemoveVariationAttachment() {
  return useBillingMutation(async ({ contractId, id, documentId }: { contractId: string; id: string; documentId: string }): Promise<Variation> =>
    unwrap(await apiClient.delete(`${variationsPath(contractId)}/${id}/attachments/${documentId}`)));
}
