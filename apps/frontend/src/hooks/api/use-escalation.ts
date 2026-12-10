import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { downloadWorkbook } from '@/lib/download-workbook';
import { useBillingMutation } from '@/hooks/api/use-billing';
import { multipart } from '@/hooks/api/use-data-import';
import type {
  EscalationBillDetail, EscalationBillSummary, EscalationRule, EscalationRuleInput, PriceIndexEntry, PriceIndexSeries,
  PriceIndexSource,
} from '@/features/billing/escalation-types';

function unwrap<T>(res: { data: { data?: T } & T }): T {
  return res.data.data ?? res.data;
}

/* Kept under the billing namespace: any escalation write refreshes the index table, the rule and the bills together. */

export function usePriceIndices(enabled = true) {
  return useQuery<PriceIndexSeries[]>({
    queryKey: ['billing', 'price-indices'],
    queryFn: async () => unwrap(await apiClient.get('/price-indices')),
    enabled,
  });
}

export function useSavePriceIndexSeries() {
  return useBillingMutation(async ({ id, input }: { id?: string; input: { name: string; source: PriceIndexSource; notes?: string } }): Promise<PriceIndexSeries> =>
    unwrap(id ? await apiClient.patch(`/price-indices/${id}`, input) : await apiClient.post('/price-indices', input)));
}

export function useDeletePriceIndexSeries() {
  return useBillingMutation(async (id: string): Promise<void> => { await apiClient.delete(`/price-indices/${id}`); });
}

export function useSavePriceIndexValues() {
  return useBillingMutation(async (values: PriceIndexEntry[]): Promise<PriceIndexSeries[]> =>
    unwrap(await apiClient.put('/price-indices/values', { values })));
}

export function useImportPriceIndices() {
  return useBillingMutation(async (file: File): Promise<{ months: number; values: number }> => {
    const form = new FormData();
    form.append('file', file);
    return unwrap(await apiClient.post('/price-indices/import', form, multipart));
  });
}

export function useEscalationRule(contractId: string) {
  return useQuery<EscalationRule | null>({
    queryKey: ['billing', 'escalation-rule', contractId],
    // A contract without a clause answers with data: null, which unwrap would read as the envelope itself.
    queryFn: async () => {
      const res = await apiClient.get<{ data: EscalationRule | null }>(`/contracts/${contractId}/escalation-rule`);
      return res.data.data ?? null;
    },
    enabled: !!contractId,
  });
}

export function useSaveEscalationRule() {
  return useBillingMutation(async ({ contractId, input }: { contractId: string; input: EscalationRuleInput }): Promise<EscalationRule> =>
    unwrap(await apiClient.put(`/contracts/${contractId}/escalation-rule`, input)));
}

export function useEscalationBills(contractId: string) {
  return useQuery<EscalationBillSummary[]>({
    queryKey: ['billing', 'escalation-bills', contractId],
    queryFn: async () => unwrap(await apiClient.get(`/contracts/${contractId}/escalation-bills`)),
    enabled: !!contractId,
  });
}

export function useEscalationBill(id: string) {
  return useQuery<EscalationBillDetail>({
    queryKey: ['billing', 'escalation-bill', id],
    queryFn: async () => unwrap(await apiClient.get(`/escalation-bills/${id}`)),
    enabled: !!id,
  });
}

export function useCreateEscalationBill() {
  return useBillingMutation(async ({ contractId, periodFrom, periodTo }: { contractId: string; periodFrom: string; periodTo: string }): Promise<EscalationBillDetail> =>
    unwrap(await apiClient.post(`/contracts/${contractId}/escalation-bills`, { periodFrom, periodTo })));
}

export function useEscalationBillAction() {
  return useBillingMutation(async ({ id, action }: { id: string; action: 'recalculate' | 'finalise' | 'delete' }): Promise<void> => {
    if (action === 'delete') await apiClient.delete(`/escalation-bills/${id}`);
    else await apiClient.post(`/escalation-bills/${id}/${action}`);
  });
}

export function useExportEscalationBill() {
  return useMutation({
    mutationFn: async (id: string): Promise<string> => {
      const { fileName, contentBase64 } = unwrap<{ fileName: string; contentBase64: string }>(await apiClient.get(`/escalation-bills/${id}/export`));
      downloadWorkbook(fileName, contentBase64);
      return fileName;
    },
  });
}
