import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { downloadWorkbook } from '@/lib/download-workbook';
import { useBillingMutation } from '@/hooks/api/use-billing';
import { invalidateStock } from '@/hooks/api/use-materials';
import type {
  ClientMaterialMovementInput, ClientMaterials, ConsumptionNorm, ConsumptionNormInput, Reconciliation,
} from '@/features/billing/reconciliation-types';

function unwrap<T>(res: { data: { data?: T } & T }): T {
  return res.data.data ?? res.data;
}

const NORMS_KEY = ['consumption-norms'];

export function useConsumptionNorms(enabled = true) {
  return useQuery<ConsumptionNorm[]>({
    queryKey: NORMS_KEY,
    queryFn: async () => unwrap(await apiClient.get('/consumption-norms')),
    enabled,
    staleTime: 30_000,
  });
}

/** Norm changes move every reconciliation that uses them. */
function useNormMutation<TInput, TResult>(request: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: NORMS_KEY });
      queryClient.invalidateQueries({ queryKey: ['billing', 'reconciliation'] });
    },
  });
}

export function useSaveConsumptionNorm() {
  return useNormMutation(async ({ id, input }: { id?: string; input: ConsumptionNormInput }): Promise<ConsumptionNorm> =>
    unwrap(id ? await apiClient.patch(`/consumption-norms/${id}`, input) : await apiClient.post('/consumption-norms', input)));
}

export function useDeleteConsumptionNorm() {
  return useNormMutation(async (id: string): Promise<void> => { await apiClient.delete(`/consumption-norms/${id}`); });
}

export function useMaterialReconciliation(contractId: string, asOf: string | null) {
  return useQuery<Reconciliation>({
    queryKey: ['billing', 'reconciliation', contractId, asOf ?? 'to-date'],
    queryFn: async () => unwrap(await apiClient.get(`/contracts/${contractId}/material-reconciliation`, { params: asOf ? { asOf } : {} })),
    enabled: !!contractId,
  });
}

export function useSaveItemNorms() {
  const queryClient = useQueryClient();
  return useBillingMutation(async ({ contractId, items }: { contractId: string; items: { contractItemId: string; normId: string | null }[] }): Promise<void> => {
    await apiClient.put(`/contracts/${contractId}/item-norms`, { items });
    await queryClient.invalidateQueries({ queryKey: NORMS_KEY });
  });
}

export function useClientMaterials(contractId: string, enabled = true) {
  return useQuery<ClientMaterials>({
    queryKey: ['billing', 'client-materials', contractId],
    queryFn: async () => unwrap(await apiClient.get(`/contracts/${contractId}/client-materials`)),
    enabled: enabled && !!contractId,
  });
}

export function useSaveClientMaterials() {
  return useBillingMutation(async ({ contractId, materials }: { contractId: string; materials: { materialId: string; issueRate: number; penalRate: number }[] }): Promise<ClientMaterials> =>
    unwrap(await apiClient.put(`/contracts/${contractId}/client-materials`, { materials })));
}

/** Receipts and returns move stock, so store and material screens refresh too. */
export function useRecordClientMaterial() {
  const queryClient = useQueryClient();
  return useBillingMutation(async ({ contractId, projectId, input }: { contractId: string; projectId: string; input: ClientMaterialMovementInput }): Promise<{ code: string }> => {
    const movement = unwrap<{ code: string }>(await apiClient.post(`/contracts/${contractId}/client-materials/movements`, input));
    invalidateStock(queryClient, projectId);
    return movement;
  });
}

export function useExportReconciliation() {
  return useMutation({
    mutationFn: async ({ contractId, asOf }: { contractId: string; asOf: string | null }): Promise<string> => {
      const { fileName, contentBase64 } = unwrap<{ fileName: string; contentBase64: string }>(
        await apiClient.get(`/contracts/${contractId}/material-reconciliation/export`, { params: asOf ? { asOf } : {} }),
      );
      downloadWorkbook(fileName, contentBase64);
      return fileName;
    },
  });
}
