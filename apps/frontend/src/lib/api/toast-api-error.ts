import { toast } from 'sonner';
import { getApiErrorCode, getApiErrorMessage } from './errors';

export const PLAN_SETTINGS_HREF = '/dashboard/settings#plan';

/** Shows a failed request's message; a plan limit also gets a way to the plan page, where the upgrade is. */
export function toastApiError(error: unknown, fallback: string): void {
  const message = getApiErrorMessage(error, fallback);
  if (getApiErrorCode(error) !== 'PLAN_LIMIT') {
    toast.error(message);
    return;
  }
  toast.error(message, {
    duration: 10_000,
    action: { label: 'See plan', onClick: () => window.location.assign(PLAN_SETTINGS_HREF) },
  });
}
