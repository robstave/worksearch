import { useState, useEffect } from 'react';
import Plot from 'react-plotly.js';
import { applicationsApi } from '../api';
import { AnalyticsFrame } from './analytics/AnalyticsFrame';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/use-toast';
import { Card } from '@/components/ui/card';
import { useChartPalette } from './analytics/useChartPalette';
import { stateEntries, STATE_LABELS } from '@/lib/stateColors';

const tokens: Record<string, string> = {
  START: 'muted-foreground',
  ...Object.fromEntries(stateEntries.map(([id, state]) => [id, state.token])),
};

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
                label: data.nodes.map((n) => STATE_LABELS[n.name] ?? 'Start'),
                color: data.nodes.map(node => palette.color(tokens[node.name] ?? 'muted-foreground')),
              },
              link: {
                source: data.links.map((l) => l.source),
                target: data.links.map((l) => l.target),
                value: data.links.map((l) => l.value),
                color: data.links.map((l) => {
                  const sourceNode = data.nodes[l.source];
                  return palette.color(tokens[sourceNode.name] ?? tokens.START, 0.25);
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
          {Object.entries(tokens)
            .filter(([key]) => data.nodes.some((n) => n.name === key))
            .map(([state, token]) => (
              <div key={state} className="flex items-center gap-2">
                <div
                  className="size-4 shrink-0 rounded"
                  style={{ backgroundColor: palette.color(token) }}
                />
                <span className="break-all text-sm text-foreground">{STATE_LABELS[state] ?? 'Start'}</span>
              </div>
            ))}
        </div>
      </Card>
      )}
    </AnalyticsFrame>
  );
}
