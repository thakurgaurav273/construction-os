'use client';

import React from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Badge, Button, Card, CardContent, Skeleton } from '@sitepilot/ui';
import { AlertTriangle, Inbox, Mail, Phone } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  usePlatformDemoRequests, useUpdateDemoRequestStatus, type DemoRequest, type DemoRequestStatus,
} from '@/hooks/api/use-platform';
import { getApiErrorMessage } from '@/lib/api/errors';

const STATUS_LABELS: Record<DemoRequestStatus, string> = { NEW: 'New', CONTACTED: 'Contacted', CLOSED: 'Closed' };

/** The next step for a request, so each card has one obvious action. */
const NEXT_STATUS: Record<DemoRequestStatus, { status: DemoRequestStatus; label: string } | null> = {
  NEW: { status: 'CONTACTED', label: 'Mark contacted' },
  CONTACTED: { status: 'CLOSED', label: 'Close' },
  CLOSED: null,
};

/** "Book a demo" requests from the public site, newest first. */
export function DemoRequestsPanel(): React.ReactElement {
  const { data: requests = [], isLoading, isError, refetch } = usePlatformDemoRequests();

  if (isLoading) return <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-24 w-full rounded-xl" />)}</div>;
  if (isError) {
    return <EmptyState icon={AlertTriangle} title="Unable to load demo requests" description="Check your connection and try again." action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>} />;
  }
  if (requests.length === 0) return <EmptyState icon={Inbox} title="No demo requests yet" description="When someone sends the Book a demo form on the public site, it shows up here." />;

  return (
    <div className="space-y-3">
      {requests.map((request) => <DemoRequestCard key={request.id} request={request} />)}
    </div>
  );
}

function DemoRequestCard({ request }: { request: DemoRequest }): React.ReactElement {
  const updateStatus = useUpdateDemoRequestStatus();
  const next = NEXT_STATUS[request.status];
  const details = [request.role, request.projectCount, format(new Date(request.createdAt), 'dd MMM yyyy, HH:mm')].filter(Boolean).join(' · ');

  async function moveTo(status: DemoRequestStatus): Promise<void> {
    try {
      await updateStatus.mutateAsync({ id: request.id, status });
      toast.success(`${request.company} marked ${STATUS_LABELS[status].toLowerCase()}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Couldn’t update the request.'));
    }
  }

  return (
    <Card className={request.status === 'NEW' ? 'border-amber-300 dark:border-amber-800' : undefined}>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{request.company}</p>
            <Badge variant={request.status === 'NEW' ? 'default' : 'secondary'}>{STATUS_LABELS[request.status]}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{request.name}{details ? ` · ${details}` : ''}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a href={`mailto:${request.email}`} className="inline-flex items-center gap-1.5 hover:underline">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              {request.email}
            </a>
            {request.phone && (
              <a href={`tel:${request.phone}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                {request.phone}
              </a>
            )}
          </div>
          {request.message && <p className="whitespace-pre-wrap text-sm">&ldquo;{request.message}&rdquo;</p>}
          {request.updatedByEmail && <p className="text-xs text-muted-foreground">Updated by {request.updatedByEmail}</p>}
        </div>
        {next && (
          <div className="flex shrink-0 gap-2">
            {request.status === 'NEW' && (
              <Button size="sm" variant="outline" disabled={updateStatus.isPending} onClick={() => moveTo('CLOSED')}>Close</Button>
            )}
            <Button size="sm" loading={updateStatus.isPending} onClick={() => moveTo(next.status)}>{next.label}</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
