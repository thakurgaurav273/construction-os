import type { Metadata } from 'next';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { AcceptInvitationForm } from '@/features/auth/components/AcceptInvitationForm';

export const metadata: Metadata = { title: 'Join your team' };

export default function AcceptInvitationPage({ params }: { params: { token: string } }) {
  return (
    <AuthShell title="Join your team" description="Set up your SitePilot access to start working with your team.">
      <AcceptInvitationForm token={params.token} />
    </AuthShell>
  );
}
