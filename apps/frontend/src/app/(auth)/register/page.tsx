import type { Metadata } from 'next';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export const metadata: Metadata = { title: 'Create account' };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your company account"
      description="Free for one live project. Add your team and more sites when you’re ready."
      asideNote="Free for one live project, up to 5 team members. No card needed."
    >
      <RegisterForm />
    </AuthShell>
  );
}
