'use client';

import React, { useState } from 'react';
import { useCurrentAccess } from '@/hooks/api/use-access';
import { ORG_ROLES } from '../constants';
import { InviteMemberDialog } from './InviteMemberDialog';
import { MembersCard } from './MembersCard';
import { PendingInvitationsCard } from './PendingInvitationsCard';
import { RolesPermissionsCard } from './RolesPermissionsCard';
import { YourAccessCard } from './YourAccessCard';

/** Settings → Members & Roles: the team, open invitations and what each role can do. */
export function MembersTab(): React.ReactElement {
  const { data: access } = useCurrentAccess();
  const canManage = access?.permissions.includes('members.manage') ?? false;
  const canManageRoles = access?.permissions.includes('roles.manage') ?? false;
  // Only owners can hand out the Owner role (enforced server-side too).
  const assignableRoles = ORG_ROLES.filter((role) => role !== 'OWNER' || access?.role === 'OWNER');
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <div className="space-y-4 sm:space-y-6">
      <MembersCard canManage={canManage} canManageRoles={canManageRoles} currentRole={access?.role} assignableRoles={assignableRoles} onInvite={() => setInviteOpen(true)} />
      {canManage && <PendingInvitationsCard />}
      {/* The whole role map is for people who manage the team; everyone else sees their own access. */}
      {canManage || canManageRoles ? <RolesPermissionsCard currentRole={access?.role} /> : <YourAccessCard />}
      {canManage && <InviteMemberDialog open={inviteOpen} onOpenChange={setInviteOpen} assignableRoles={assignableRoles} />}
    </div>
  );
}
