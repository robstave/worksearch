import { WORK_LOCATIONS } from '@/lib/workLocation';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Plot from 'react-plotly.js';
import { applicationsApi } from '../api';
import { AnalyticsFrame } from './analytics/AnalyticsFrame';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/use-toast';
import { Card } from '@/components/ui/card';
import { useChartPalette } from './analytics/useChartPalette';
import { Button } from '@/components/ui/button';
import { formatApplicationDate } from '@/lib/applicationDate';

const LOCATION_LABELS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(WORK_LOCATIONS).map(([id, location]) => [id, location.label])),
  UNSPECIFIED: 'Unspecified',
};

const LOCATION_COLOR_INDEX: Record<string, number> = { REMOTE: 0, HYBRID: 3, ONSITE: 2, CONTRACT: 4 };

interface DistributionData {
  locations: Array<{ location: string; count: number }>;
  tags: Array<{ tag: string; count: number }>;
  hot: Array<{ id: string; company: string; jobTitle: string; appliedAt: string | null }>;
}

export function DistributionPage() {
  const toast = useToast();
  const palette = useChartPalette();
  const navigate = useNavigate();
  const [data, setData] = useState<DistributionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const [locations, tags, hotInterviews] = await Promise.all([
          applicationsApi.getWorkLocationDistribution(),
          applicationsApi.getTagDistribution(25),
          applicationsApi.getHotInterviews(),
        ]);

        setData({
          locations: locations.items,
          tags: tags.items,
          hot: hotInterviews.items,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load distribution data';
          setError(message);
          toast(message, 'destructive');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [toast]);

  const sortedTags = useMemo(() => (data?.tags ?? []).slice().sort((a, b) => b.count - a.count), [data?.tags]);

  const handleUnhot = async (applicationId: string) => {
    try {
      await applicationsApi.update(applicationId, { hot: false });
      toast('Hot flag removed.', 'success');
      setData((prev) => (prev ? { ...prev, hot: prev.hot.filter((item) => item.id !== applicationId) } : prev));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update hot status';
      toast(message, 'destructive');
    }
  };

  return (
    <AnalyticsFrame description="Distribution insights for work location, tags, and hot interview follow-ups" loading={loading} error={error}>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <Card>
          <h2 className="text-lg font-semibold text-foreground mb-1">Work Location Distribution</h2>
          <p className="text-sm text-muted-foreground mb-4">All-time distribution across remote, hybrid, onsite, and contract roles</p>
          {(data?.locations.length ?? 0) === 0 ? (
            <EmptyState title="No work location data yet." />
          ) : (
            <Plot
              data={[
                {
                  type: 'pie',
                  labels: data?.locations.map((item) => LOCATION_LABELS[item.location] ?? item.location),
                  values: data?.locations.map((item) => item.count),
                  marker: {
                    colors: data?.locations.map((item) => palette.categories[LOCATION_COLOR_INDEX[item.location]] ?? palette.muted),
                  },
                  textinfo: 'label+percent',
                },
              ]}
              layout={{
                paper_bgcolor: palette.surface,
                plot_bgcolor: palette.surface,
                font: { color: palette.foreground },
                margin: { t: 10, r: 10, b: 10, l: 10 },
                height: 360,
                showlegend: false,
              }}
              config={{ displayModeBar: false, responsive: true }}
              style={{ width: '100%', height: '360px' }}
            />
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-foreground mb-1">Top Tags</h2>
          <p className="text-sm text-muted-foreground mb-4">Top 25 most-used tags across all applications</p>
          {sortedTags.length === 0 ? (
            <EmptyState title="No tag data yet." />
          ) : (
            <Plot
              data={[
                {
                  type: 'bar',
                  orientation: 'h',
                  y: sortedTags.map((item) => item.tag).reverse(),
                  x: sortedTags.map((item) => item.count).reverse(),
                  marker: { color: palette.primary },
                },
              ]}
              layout={{
                paper_bgcolor: palette.surface,
                plot_bgcolor: palette.surface,
                font: { color: palette.foreground },
                margin: { t: 10, r: 10, b: 40, l: 120 },
                height: 360,
                xaxis: { title: { text: 'Count' }, gridcolor: palette.border },
                yaxis: { automargin: true },
              }}
              config={{ displayModeBar: false, responsive: true }}
              style={{ width: '100%', height: '360px' }}
            />
          )}
        </Card>
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-foreground mb-1">Hot Interviews</h2>
        <p className="text-sm text-muted-foreground mb-4">Priority interview applications currently marked as hot</p>

        {!data || data.hot.length === 0 ? (
          <EmptyState title="No hot interviews right now." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-3 py-2 text-left text-foreground">Company</th>
                  <th className="px-3 py-2 text-left text-foreground">Position</th>
                  <th className="px-3 py-2 text-left text-foreground">Applied Date</th>
                  <th className="px-3 py-2 text-right text-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.hot.map((item) => (
                  <tr key={item.id} className="border-b border-border/50">
                    <td className="px-3 py-2 text-foreground">{item.company}</td>
                    <td className="px-3 py-2 text-foreground">{item.jobTitle}</td>
                    <td className="px-3 py-2 text-foreground">
                      {item.appliedAt
                        ? formatApplicationDate(item.appliedAt, 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                        : '—'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline"
                          onClick={() => navigate(`/applications/list?applicationId=${item.id}`)}
                          className="min-h-10"
                        >
                          View in List
                        </Button>
                        <Button variant="outline"
                          onClick={() => handleUnhot(item.id)}
                          className="min-h-10"
                        >
                          Unhot
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AnalyticsFrame>
  );
}
