import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { DemoRequestValues } from '../validation/demo-request.schema';

export function useCreateDemoRequest(): UseMutationResult<void, Error, DemoRequestValues> {
  return useMutation({
    mutationFn: async (values: DemoRequestValues): Promise<void> => {
      await apiClient.post('/public/demo-requests', {
        ...values,
        phone: values.phone || undefined,
        role: values.role || undefined,
        message: values.message || undefined,
        website: values.website || undefined,
      });
    },
  });
}
