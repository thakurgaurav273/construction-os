'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/store/auth.store';
import { getApiErrorMessage } from '@/lib/api/errors';
import { authApi } from '../api/auth.api';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemoLoginEnabled, type DemoAccount } from '../demo-accounts';

/** One-click sign-in to the seeded demo workspace, one button per role. */
export function DemoAccountPicker(): React.ReactElement {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  if (!isDemoLoginEnabled()) {
    return (
      <div className="rounded-lg border border-dashed p-4 sm:p-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">The demo workspace isn&apos;t enabled here.</p>
        <p className="mt-1">Set NEXT_PUBLIC_DEMO_PASSWORD and run the database seed to turn it on.</p>
        <Link href="/login" className="mt-4 inline-block font-medium text-foreground underline underline-offset-4">
          Back to sign in
        </Link>
      </div>
    );
  }

  async function signInAs(account: DemoAccount): Promise<void> {
    setPendingEmail(account.email);
    try {
      const data = await authApi.login({ email: account.email, password: DEMO_PASSWORD });
      setAuth(data.user, data.organization);
      router.push('/dashboard');
      router.refresh();
    } catch (error) {
      setPendingEmail(null);
      toast.error(getApiErrorMessage(error, "Couldn't open the demo. Check the database has been seeded."));
    }
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {DEMO_ACCOUNTS.map((account) => {
          const Icon = account.icon;
          const isPending = pendingEmail === account.email;
          return (
            <li key={account.email}>
              <button
                type="button"
                onClick={() => signInAs(account)}
                disabled={pendingEmail !== null}
                aria-label={`Sign in as ${account.name}, ${account.role}`}
                className="group flex w-full items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-foreground/30 hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-foreground">{account.role}</span>
                    <span className="truncate text-xs text-muted-foreground">{account.name}</span>
                  </span>
                  <span className="mt-1 block text-sm leading-snug text-muted-foreground">{account.summary}</span>
                </span>
                {isPending ? (
                  <Loader2 className="mt-1.5 h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
                ) : (
                  <ArrowRight className="mt-1.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="pt-3 text-center text-sm text-muted-foreground">
        Have an account?{' '}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
