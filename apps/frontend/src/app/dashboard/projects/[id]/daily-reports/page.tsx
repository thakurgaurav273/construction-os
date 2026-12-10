'use client';

import { useProjectOpenForWork } from '@/hooks/api/use-projects';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus, Search, Filter, FileText, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader } from '@sitepilot/ui';
import { Button } from '@sitepilot/ui';
import { Input } from '@sitepilot/ui';
import { Skeleton } from '@sitepilot/ui';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@sitepilot/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { useDailyReports } from '@/hooks/api/use-daily-reports';
import { DailyReportStatusBadge } from '@/features/daily-reports/components/DailyReportStatusBadge';
import { REPORT_STATUS_OPTIONS } from '@/features/daily-reports/constants';
import { Can } from '@/components/shared/Can';
import { MobileCard, MobileCardList, useIncrementalItems } from '@/components/shared/MobileList';

export default function DailyReportsListPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { data: reports = [], isLoading, isError, refetch } = useDailyReports(params.id);
  const isOpen = useProjectOpenForWork(params.id);

  const filtered = reports.filter((report) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      query === '' ||
      (report.submittedBy?.name ?? '').toLowerCase().includes(query) ||
      (report.weather ?? '').toLowerCase().includes(query) ||
      (report.workCompleted ?? '').toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'all' || report.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const phoneList = useIncrementalItems(filtered, `${search}|${statusFilter}`);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 sm:space-y-6 max-w-6xl mx-auto"
    >
      <div className="flex flex-col sm:flex-row items-start justify-between space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Daily Reports</h2>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">Track daily site progress, weather, and safety logs.</p>
        </div>
        {isOpen && (
          <Can permission="dailyReport.write">
            <Link href={`/dashboard/projects/${params.id}/daily-reports/new`}>
              <Button className="shadow-lg shadow-primary/20">
                <Plus className="mr-2 h-4 w-4" /> New Report
              </Button>
            </Link>
          </Can>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/20">
          <div className="flex items-center gap-4 w-full max-w-sm">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search reports..."
                className="pl-9 bg-background"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {REPORT_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 sm:p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-muted-foreground">Unable to load daily reports. Check your connection and retry.</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              className="m-6"
              icon={FileText}
              title="No daily reports yet"
              description="Record today's progress, labour and site issues so the team has a daily record of this project."
              action={isOpen ? (
                <Can permission="dailyReport.write">
                  <Button asChild>
                    <Link href={`/dashboard/projects/${params.id}/daily-reports/new`}>
                      <Plus className="mr-2 h-4 w-4" /> New Report
                    </Link>
                  </Button>
                </Can>
              ) : undefined}
            />
          ) : (
            <>
              <MobileCardList
                className="p-4"
                items={phoneList.visible}
                getKey={(report) => report.id}
                hasMore={phoneList.hasMore}
                onLoadMore={phoneList.loadMore}
                empty={<p className="py-12 text-center text-sm text-muted-foreground">No reports match your filters.</p>}
                renderCard={(report) => (
                  <MobileCard
                    href={`/dashboard/projects/${params.id}/daily-reports/${report.id}`}
                    title={format(new Date(report.date), 'MMM dd, yyyy')}
                    subtitle={report.submittedBy?.name ?? '-'}
                    aside={<DailyReportStatusBadge status={report.status} />}
                    meta={[
                      { label: 'Labour', value: report.labourCount },
                      {
                        label: 'Issues',
                        value: report.issues.length > 0
                          ? <span className="font-medium text-amber-600">{report.issues.length} logged</span>
                          : 'None',
                      },
                      { label: 'Weather', value: report.weather ?? '-' },
                    ]}
                  />
                )}
              />
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/30">
                    <tr>
                      <th className="px-4 sm:px-6 py-4 font-medium">Date</th>
                      <th className="px-4 sm:px-6 py-4 font-medium">Author</th>
                      <th className="px-4 sm:px-6 py-4 font-medium">Weather</th>
                      <th className="px-4 sm:px-6 py-4 font-medium">Labour</th>
                      <th className="px-4 sm:px-6 py-4 font-medium">Issues</th>
                      <th className="px-4 sm:px-6 py-4 font-medium">Status</th>
                      <th className="px-4 sm:px-6 py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-muted-foreground">No reports match your filters.</td>
                      </tr>
                    ) : filtered.map((report) => {
                      const issueCount = report.issues.length;
                      return (
                        <tr key={report.id} className="hover:bg-muted/10 transition-colors group">
                          <td className="px-4 sm:px-6 py-4 font-medium flex items-center">
                            <FileText className="mr-3 h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                            {format(new Date(report.date), 'MMM dd, yyyy')}
                          </td>
                          <td className="px-4 sm:px-6 py-4">{report.submittedBy?.name ?? '-'}</td>
                          <td className="px-4 sm:px-6 py-4 text-muted-foreground">{report.weather ?? '-'}</td>
                          <td className="px-4 sm:px-6 py-4 text-muted-foreground">{report.labourCount}</td>
                          <td className="px-4 sm:px-6 py-4">
                            {issueCount > 0 ? (
                              <span className="flex items-center text-amber-600 font-medium">
                                <AlertCircle className="mr-1.5 h-3.5 w-3.5" /> {issueCount} logged
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-4 sm:px-6 py-4">
                            <DailyReportStatusBadge status={report.status} />
                          </td>
                          <td className="px-4 sm:px-6 py-4 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => router.push(`/dashboard/projects/${params.id}/daily-reports/${report.id}`)}
                            >
                              View
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
