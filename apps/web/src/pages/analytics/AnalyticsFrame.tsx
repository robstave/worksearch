import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';

const tabs = [
  ['heatmap', 'Heatmap'],
  ['timeline', 'Timeline'],
  ['sankey', 'Flow'],
  ['distribution', 'Distribution'],
];

type Props = {
  description: string;
  loading: boolean;
  error: string;
  children?: ReactNode;
};

export function AnalyticsFrame({ description, loading, error, children }: Props) {
  const { pathname } = useLocation();
  return (
    <div className="min-w-0 space-y-5">
      <PageHeader title="Analytics" description={description} />
      <nav aria-label="Analytics views" className="flex flex-wrap gap-1">
        {tabs.map(([path, label]) => (
          <Button key={path} asChild variant={pathname.endsWith('/' + path) ? 'secondary' : 'ghost'} className="min-h-10 px-3">
            <NavLink to={'/analytics/' + path}>{label}</NavLink>
          </Button>
        ))}
      </nav>
      {loading ? (
        <div role="status">
          <span className="sr-only">Loading analytics</span>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <p className="rounded-md border border-destructive p-4 text-foreground">{error}</p>
      ) : children}
    </div>
  );
}
