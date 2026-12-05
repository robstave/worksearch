import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { applicationsApi } from '../api';
import type { Application, AppState } from '../api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useToast } from '@/components/ui/use-toast';
import { STATE_CLASSES, STATE_LABELS } from '@/lib/stateColors';

const COLUMNS = Object.keys(STATE_CLASSES) as AppState[];

function formatTimeAgo(dateStr: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'today';
  if (diffDays === 1) return '1d ago';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return `${Math.floor(diffDays / 30)}mo ago`;
}

interface ApplicationCardProps {
  app: Application;
  onDragStart: (app: Application) => void;
  onClick: () => void;
  onQuickMove?: (app: Application, toState: AppState) => void;
}

function ApplicationCard({ app, onDragStart, onClick, onQuickMove }: ApplicationCardProps) {
  const handleQuickMove = (e: React.MouseEvent, toState: AppState) => {
    e.stopPropagation();
    onQuickMove?.(app, toState);
  };

  return (
    <Card
      draggable
      onDragStart={() => onDragStart(app)}
      onClick={onClick}
      className="cursor-pointer p-2 transition-colors hover:border-ring sm:p-2"
    >
      <Button variant="ghost" onClick={event => { event.stopPropagation(); onClick(); }}
        className="h-auto min-h-10 w-full flex-col items-start gap-0 whitespace-normal px-1 text-left">
        <span className="w-full truncate font-medium">{app.company.name}</span>
        <span className="w-full truncate text-xs text-muted-foreground">{app.jobTitle}</span>
      </Button>
      <div className="flex items-center justify-between mt-1.5">
        <div className="flex gap-1 flex-wrap">
          {app.tags.slice(0, 2).map((tag) => (
            <Badge
              key={tag}
              className="max-w-24 truncate px-1 py-0.5"
            >
              {tag}
            </Badge>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {formatTimeAgo(app.lastTransitionAt || app.updatedAt)}
        </span>
      </div>
      {/* Quick action buttons */}
      {(app.currentState === 'INTERESTED' || app.currentState === 'APPLIED') && (
        <div className="flex gap-1 mt-1.5 justify-end">
          {app.currentState === 'INTERESTED' && (
            <Button variant="ghost" size="icon"
              onClick={(e) => handleQuickMove(e, 'TRASH')}
              className="size-10"
              title="Move to Trash"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </Button>
          )}
          {app.currentState === 'APPLIED' && (
            <Button variant="ghost" size="icon"
              onClick={(e) => handleQuickMove(e, 'REJECTED')}
              className="size-10"
              title="Move to Rejected"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

interface ColumnProps {
  label: string;
  color: string;
  apps: Application[];
  draggingApp: Application | null;
  onDrop: () => void;
  onDragStart: (app: Application) => void;
  onCardClick: (app: Application) => void;
  onQuickMove: (app: Application, toState: AppState) => void;
  isDragOver: boolean;
  onDragOver: () => void;
  onDragLeave: () => void;
}

function Column({
  label,
  color,
  apps,
  draggingApp,
  onDrop,
  onDragStart,
  onCardClick,
  onQuickMove,
  isDragOver,
  onDragOver,
  onDragLeave,
}: ColumnProps) {
  return (
    <div
      className={`w-full rounded-lg border bg-surface flex flex-col max-h-full ${
        isDragOver ? 'ring-2 ring-ring' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver();
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault();
        onDragLeave();
        if (draggingApp) {
          onDrop();
        }
      }}
    >
      <div className="p-2 border-b border-border flex items-center gap-2">
        <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
        <span className="font-medium text-foreground text-sm">{label}</span>
        <span className="ml-auto text-xs text-muted-foreground">{apps.length}</span>
      </div>
      <div className="p-1.5 flex-1 overflow-y-auto space-y-1.5">
        {apps.length === 0 ? (
          <EmptyState title="No applications" className="p-3 [&_h2]:text-sm [&_h2]:font-normal" />
        ) : (
          apps.map((app) => (
            <ApplicationCard
              key={app.id}
              app={app}
              onDragStart={onDragStart}
              onClick={() => onCardClick(app)}
              onQuickMove={onQuickMove}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function BoardPage() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<Application[]>([]);
  const [columnTotals, setColumnTotals] = useState<Record<AppState, number> | null>(null);
  const [columnHasMore, setColumnHasMore] = useState<Record<AppState, boolean> | null>(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const { confirmationDialog, requestConfirmation } = useConfirmDialog();
  const [dragging, setDragging] = useState<Application | null>(null);
  const [dragOverState, setDragOverState] = useState<AppState | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollIntervalRef = useRef<number | null>(null);

  // Auto-scroll when dragging near edges
  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (!scrollContainerRef.current || !dragging) return;
    
    const container = scrollContainerRef.current;
    const rect = container.getBoundingClientRect();
    const scrollZone = 80; // pixels from edge to trigger scroll
    const scrollSpeed = 15; // pixels per frame
    
    const mouseX = e.clientX;
    
    // Clear any existing scroll interval
    if (scrollIntervalRef.current) {
      cancelAnimationFrame(scrollIntervalRef.current);
      scrollIntervalRef.current = null;
    }
    
    const scroll = () => {
      if (!scrollContainerRef.current) return;
      
      if (mouseX < rect.left + scrollZone) {
        // Scroll left
        scrollContainerRef.current.scrollLeft -= scrollSpeed;
        scrollIntervalRef.current = requestAnimationFrame(scroll);
      } else if (mouseX > rect.right - scrollZone) {
        // Scroll right
        scrollContainerRef.current.scrollLeft += scrollSpeed;
        scrollIntervalRef.current = requestAnimationFrame(scroll);
      }
    };
    
    if (mouseX < rect.left + scrollZone || mouseX > rect.right - scrollZone) {
      scroll();
    }
  }, [dragging]);

  const stopAutoScroll = useCallback(() => {
    if (scrollIntervalRef.current) {
      cancelAnimationFrame(scrollIntervalRef.current);
      scrollIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const res = await applicationsApi.getBoardData({ limitPerState: 25 });
        const merged = COLUMNS.flatMap((col) => res.columns[col]?.items ?? []);
        const totals = COLUMNS.reduce(
          (acc, col) => {
            acc[col] = res.columns[col]?.total ?? 0;
            return acc;
          },
          {} as Record<AppState, number>
        );
        const hasMore = COLUMNS.reduce(
          (acc, col) => {
            acc[col] = res.columns[col]?.hasMore ?? false;
            return acc;
          },
          {} as Record<AppState, boolean>
        );

        if (!active) return;
        setApplications(merged);
        setColumnTotals(totals);
        setColumnHasMore(hasMore);
      } catch (err) {
        if (active) toast(err instanceof Error ? err.message : 'Failed to load data', 'destructive');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadData();
    return () => { active = false; };
  }, [toast]);

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  const handleDrop = async (app: Application, toState: AppState) => {
    if (app.currentState === toState) return;

    if (toState === 'TRASH') {
      const accepted = await requestConfirmation({
        title: 'Move application to Trash?',
        description: `Move ${app.jobTitle} at ${app.company.name} to Trash.`,
        confirmLabel: 'Move to Trash',
      });
      if (!accepted) return;
    }
    // Optimistically update this card while the move is pending.
    setApplications((apps) =>
      apps.map((a) => (a.id === app.id ? { ...a, currentState: toState } : a))
    );
    setDragging(null);

    try {
      await applicationsApi.move(app.id, toState);
      toast(`Moved application to ${STATE_LABELS[toState]}.`, 'success');
    } catch (err) {
      // Revert on error
      setApplications(apps => apps.map(item => item.id === app.id && item.currentState === toState ? { ...item, currentState: app.currentState } : item));
      toast(err instanceof Error ? err.message : 'Failed to move application', 'destructive');
    }
  };

  if (loading) {
    return <div role="status" className="space-y-4">
      <span className="sr-only">Loading board</span>
      <Skeleton className="h-10 w-52" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map(key => <Skeleton key={key} className="h-52" />)}
      </div>
    </div>;
  }

  const appsByState = COLUMNS.reduce(
    (acc, col) => {
      acc[col] = applications.filter((a) => a.currentState === col);
      return acc;
    },
    {} as Record<AppState, Application[]>
  );

  return (
    <div className="flex h-[calc(100dvh-8rem)] min-h-80 min-w-0 flex-col">
      {confirmationDialog}
      <PageHeader title="Applications Board" className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Button className="min-h-10" onClick={() => navigate('/applications/new')}>+ Add Application</Button>
      </PageHeader>

      <div 
        ref={scrollContainerRef}
        className="flex min-h-0 min-w-0 flex-1 gap-3 overflow-x-auto pb-4"
        onDragOver={handleDragOver}
        onDragEnd={() => { stopAutoScroll(); setDragOverState(null); setDragging(null); }}
        onDrop={stopAutoScroll}
      >
        {COLUMNS.map((col) => (
          <div key={col} className="flex w-60 max-w-full shrink-0 flex-col">
            <Column
              label={STATE_LABELS[col]}
              color={STATE_CLASSES[col]}
              apps={appsByState[col]}
              draggingApp={dragging}
              onDragStart={setDragging}
              onDrop={() => {
                if (dragging) {
                  handleDrop(dragging, col);
                }
              }}
              onCardClick={(app) => navigate(`/applications/${app.id}`)}
              onQuickMove={handleDrop}
              isDragOver={dragOverState === col}
              onDragOver={() => setDragOverState(col)}
              onDragLeave={() => setDragOverState(null)}
            />
            {columnHasMore?.[col] && (
              <div className="mt-1.5 text-xs text-muted-foreground text-center">
                Showing 25 of {columnTotals?.[col] ?? 25}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
