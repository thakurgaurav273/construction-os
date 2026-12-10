import type { Metadata } from 'next';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { DemoAccountPicker } from '@/features/auth/components/DemoAccountPicker';

export const metadata: Metadata = { title: 'Demo workspace' };

export default function DemoPage() {
  return (
    <AuthShell
      title="Explore the demo workspace"
      description="Shree Ganesh Constructions, a demo company with four live projects, a 60-person workforce, purchase orders, stock, invoices and RA bills. Pick a role to see SitePilot through their eyes."
    >
      <DemoAccountPicker />
    </AuthShell>
  );
}
