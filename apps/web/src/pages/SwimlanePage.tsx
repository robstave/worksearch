import { useEffect, useMemo, useState } from 'react';
import { applicationsApi, type SwimlaneApp } from '../api';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { AnalyticsFrame } from './analytics/AnalyticsFrame';
import { buildTimeline } from './SwimlanePage/buildTimeline';
import { TimelineChart } from './SwimlanePage/TimelineChart';
import {
  STATE_COLORS,
  STATE_LABELS,
  TERMINAL_MARKERS,
  isTerminalState,
} from '@/lib/stateColors';

/** Active-state colors used in the legend (non-terminal only) */
const ACTIVE_STATE_COLORS = Object.fromEntries(
  Object.entries(STATE_COLORS).filter(
    ([k]) => !isTerminalState(k) && k !== 'START' && k !== 'INTERESTED' && k !== 'TRASH',
  ),
);

export function SwimlanePage() {
  const toast = useToast();
  const [data, setData] = useState<SwimlaneApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [daysFilter, setDaysFilter] = useState<number | null>(null);
  useEffect(() => {
    const loadData = async () => {
      try {
        const swimlane = await applicationsApi.getSwimlaneData();
        setData(swimlane);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load data';
        setError(message);
        toast(message, 'destructive');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [toast]);

  const timeline = useMemo(() => buildTimeline(data, daysFilter), [data, daysFilter]);
  const { rows } = timeline;
  return (
    <AnalyticsFrame description="Application timeline showing the lifecycle of each application" loading={loading} error={error}>
        {/* Time Range Filter */}
        <div className="flex items-center gap-2">
          <Label htmlFor="days-filter" className="text-sm text-muted-foreground">
            Show:
          </Label>
          <Select
            id="days-filter"
            value={daysFilter || ''}
            onChange={(e) => setDaysFilter(e.target.value ? Number(e.target.value) : null)}
            className="min-h-10 w-auto"
          >
            <option value="">All Time</option>
            <option value="30">Last 30 Days</option>
            <option value="60">Last 60 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="180">Last 180 Days</option>
            <option value="365">Last Year</option>
          </Select>
        </div>

      {rows.length === 0 ? (
        <EmptyState title="No application timeline data yet." description="Applications need to be in APPLIED state or beyond to appear here." />
      ) : (
        <Card>
          {/* Legend */}
          <div className="flex flex-wrap gap-4 mb-4 text-xs">
            {Object.entries(ACTIVE_STATE_COLORS).map(([state, color]) => (
              <div key={state} className="flex items-center gap-1.5">
                <div
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: color }}
                />
                <span className="text-foreground">{STATE_LABELS[state] || state}</span>
              </div>
            ))}
            <div className="w-px bg-border mx-1" />
            {Object.entries(TERMINAL_MARKERS).map(([state, info]) => (
              <div key={state} className="flex items-center gap-1.5">
                <span style={{ color: STATE_COLORS[state] }}>{info.symbol}</span>
                <span className="text-foreground">{info.label}</span>
              </div>
            ))}
          </div>

          <div className="text-xs text-muted-foreground mb-3">
            {rows.length} application{rows.length !== 1 ? 's' : ''} tracked
          </div>

          <TimelineChart {...timeline} />
        </Card>
      )}
    </AnalyticsFrame>
  );
}
