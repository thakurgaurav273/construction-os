import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { LoginForm } from '@/features/auth/components/LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <AuthShell title="Sign in to SitePilot" description="Welcome back. Pick up where your sites left off.">
      {/* LoginForm reads ?redirect=, which needs a Suspense boundary when the page is prerendered. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
