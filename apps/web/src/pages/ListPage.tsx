import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applicationsApi, type Application, type AppState } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/use-toast';
import { formatApplicationDate } from '@/lib/applicationDate';
import { ApplicationActivity } from './ListPage/ApplicationActivity';
import { ApplicationResults, type SortField } from './ListPage/ApplicationResults';

export function ListPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [applications, setApplications] = useState<Application[]>([]);
  const [stats, setStats] = useState<{ applied: number; interviewed: number; passedOn: number } | null>(null);
  const [timeline, setTimeline] = useState<Array<{ date: string; count: number; companies: string[] }>>([]);
  const [timelineDays, setTimelineDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [applicationIdFilter, setApplicationIdFilter] = useState(searchParams.get('applicationId') || '');
  const [stateFilter, setStateFilter] = useState<AppState | ''>('');
  const [appliedDateFilter, setAppliedDateFilter] = useState<string>(searchParams.get('appliedDate') || ''); // YYYY-MM-DD format
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const limit = 20;

  useEffect(() => {
    setPage(1); // Reset to page 1 when filters or sort change
  }, [search, applicationIdFilter, stateFilter, appliedDateFilter, sortField, sortOrder]);

  useEffect(() => {
    let active = true;
    async function loadApplications() {
      try {
        const [res, statsRes, timelineRes] = await Promise.all([
          applicationsApi.list({
            search: search || undefined,
            applicationId: applicationIdFilter || undefined,
            state: stateFilter || undefined,
            appliedDate: appliedDateFilter || undefined,
            sort: sortField,
            order: sortOrder,
            page,
            limit,
          }),
          applicationsApi.getStats(),
          applicationsApi.getTimeline(timelineDays),
        ]);
        if (!active) return;
        setApplications(res.items);
        setTotalPages(res.totalPages);
        setTotal(res.total);
        setStats(statsRes);
        setTimeline(timelineRes.timeline);
      } catch (err) {
        if (active) toast(err instanceof Error ? err.message : 'Failed to load applications', 'destructive');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadApplications();
    return () => { active = false; };
  }, [search, applicationIdFilter, stateFilter, appliedDateFilter, sortField, sortOrder, page, timelineDays, toast]);

  if (loading) {
    return <div role="status" className="space-y-4">
      <span className="sr-only">Loading applications</span>
      <Skeleton className="h-24" /><Skeleton className="h-32" /><Skeleton className="h-64" />
    </div>;
  }

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const handleToggleHot = async (e: React.MouseEvent, app: Application) => {
    e.stopPropagation(); // Don't navigate to detail page
    try {
      await applicationsApi.update(app.id, { hot: !app.hot });
      toast(app.hot ? 'Removed hot flag.' : 'Marked application as hot.', 'success');
      setApplications((prev) =>
        prev.map((a) =>
          a.id === app.id
            ? { ...a, hot: !a.hot, hotDate: !a.hot ? new Date().toISOString() : null }
            : a
        )
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to toggle hot', 'destructive');
    }
  };

  return (
    <div>
      <ApplicationActivity stats={stats} timeline={timeline} days={timelineDays} selectedDate={appliedDateFilter}
        onDaysChange={setTimelineDays} onDateChange={setAppliedDateFilter} />

      <PageHeader title="Applications List" className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild className="min-h-10"><Link to="/applications/new">+ Add Application</Link></Button>
          <Button asChild variant="outline" className="min-h-10"><Link to="/applications/board">Switch to Board View →</Link></Button>
        </div>
      </PageHeader>

      {/* Active filter indicator */}
      {appliedDateFilter && (
        <div className="mb-4 p-3 rounded border bg-surface-raised flex flex-wrap items-center justify-between gap-2">
          <span>
            Showing applications applied on {formatApplicationDate(appliedDateFilter, 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
          <Button variant="outline"
            onClick={() => setAppliedDateFilter('')}
            className="min-h-10"
          >
            Clear filter
          </Button>
        </div>
      )}

      {applicationIdFilter && (
        <div className="mb-4 p-3 rounded border bg-surface-raised flex flex-wrap items-center justify-between gap-2">
          <span>Showing a specific application from analytics follow-up.</span>
          <Button variant="outline"
            onClick={() => setApplicationIdFilter('')}
            className="min-h-10"
          >
            Clear filter
          </Button>
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input aria-label="Search company or job title"
          type="text"
          placeholder="Search company or job title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-10"
        />
        <Select aria-label="Filter by application state"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value as AppState | '')}
          className="min-h-10"
        >
          <option value="">All States</option>
          <option value="INTERESTED">Interested</option>
          <option value="APPLIED">Applied</option>
          <option value="SCREENING">Screening</option>
          <option value="INTERVIEW">Interview</option>
          <option value="OFFER">Offer</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="REJECTED">Rejected</option>
          <option value="GHOSTED">Ghosted</option>
          <option value="TRASH">Trash</option>
        </Select>
      </div>

      {applications.length === 0 ? (
        <EmptyState title="No applications found.">
          <Button asChild variant="link" className="min-h-10"><Link to="/applications/new">Add an application</Link></Button>
        </EmptyState>
      ) : (
        <ApplicationResults applications={applications} sortField={sortField} sortOrder={sortOrder}
          onSort={handleSort} onSortChange={(field, order) => { setSortField(field); setSortOrder(order); }}
          onToggleHot={handleToggleHot} />
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1} - {Math.min(page * limit, total)} of {total} applications
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="min-h-10"
            >
              Previous
            </Button>
            <span className="px-3 py-1 text-foreground">
              Page {page} of {totalPages}
            </span>
            <Button variant="outline"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="min-h-10"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
