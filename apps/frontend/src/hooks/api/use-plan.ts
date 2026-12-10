import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/auth.store';

export type OrganizationPlan = 'STARTER' | 'GROWTH' | 'ENTERPRISE';
export type PlanResource = 'projects' | 'members' | 'warehouses';

export interface PlanUsageItem {
  used: number;
  /** null means unlimited. */
  limit: number | null;
}

/** Mirrors PlanView in the backend's plans.service.ts. */
export interface PlanView {
  plan: OrganizationPlan;
  effectivePlan: OrganizationPlan;
  planName: string;
  onTrial: boolean;
  trialEndsAt: string | null;
  trialDaysLeft: number;
  usage: Record<PlanResource, PlanUsageItem>;
}

/** Usage moves whenever a project, invitation or store is added, so it is fetched fresh each time it is shown. */
export function usePlan() {
  const organizationId = useAuthStore((state) => state.organization?.id);
  return useQuery<PlanView>({
    queryKey: ['plan', organizationId],
    queryFn: async () => {
      const res = await apiClient.get('/plan');
      return res.data.data ?? res.data;
    },
    enabled: !!organizationId,
    staleTime: 0,
  });
}
