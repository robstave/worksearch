import { useState, useEffect } from 'react';
import Plot from 'react-plotly.js';
import { applicationsApi } from '../api';
import { AnalyticsFrame } from './analytics/AnalyticsFrame';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/use-toast';
import { Card } from '@/components/ui/card';
import { useChartPalette } from './analytics/useChartPalette';
import { STATE_COLORS } from '@/lib/stateColors';

export function SankeyPage() {
  const toast = useToast();
  const palette = useChartPalette();
  const [data, setData] = useState<{
    nodes: Array<{ name: string }>;
    links: Array<{ source: number; target: number; value: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const sankeyData = await applicationsApi.getSankeyData();
        setData(sankeyData);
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

  return (
    <AnalyticsFrame description="Sankey diagram showing how your applications move through different states" loading={loading} error={error}>
      {!data || data.nodes.length === 0 ? (
        <EmptyState title="No application flow data yet." description="Start applying to jobs to see your application journey!" />
      ) : (
      <Card className="p-3 sm:p-6">
        <Plot
          data={[
            {
              type: 'sankey',
              orientation: 'h',
              node: {
                pad: 15,
                thickness: 20,
                line: {
                  color: palette.surface,
                  width: 2,
                },
                label: data.nodes.map((n) => n.name),
                color: data.nodes.map(node => STATE_COLORS[node.name] ?? palette.muted),
              },
              link: {
                source: data.links.map((l) => l.source),
                target: data.links.map((l) => l.target),
                value: data.links.map((l) => l.value),
                color: data.links.map((l) => {
                  const sourceNode = data.nodes[l.source];
                  const color = STATE_COLORS[sourceNode.name] ?? STATE_COLORS.START;
                  return color + '40';
                }),
              },
            },
          ]}
          layout={{
            title: {
              text: '',
            },
            font: {
              size: 12,
              color: palette.foreground,
            },
            paper_bgcolor: palette.surface,
            plot_bgcolor: palette.surface,
            height: 600,
            margin: { t: 20, r: 20, b: 20, l: 20 },
          }}
          config={{
            displayModeBar: false,
            responsive: true,
          }}
          style={{ width: '100%', height: '600px' }}
        />

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(STATE_COLORS)
            .filter(([key]) => data.nodes.some((n) => n.name === key))
            .map(([state, color]) => (
              <div key={state} className="flex items-center gap-2">
                <div
                  className="size-4 shrink-0 rounded"
                  style={{ backgroundColor: color }}
                />
                <span className="break-all text-sm text-foreground">{state}</span>
              </div>
            ))}
        </div>
      </Card>
      )}
    </AnalyticsFrame>
  );
}
