import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { STATE_LABELS, TERMINAL_MARKERS } from '@/lib/stateColors';
import type { buildTimeline } from './buildTimeline';

const ROW_HEIGHT = 40;
const ROW_GAP = 4;
const LABEL_WIDTH = 220;
const CHART_PADDING_RIGHT = 20;
const TOP_AXIS_HEIGHT = 30;

export function TimelineChart({ rows, ticks, minDate, maxDate }: ReturnType<typeof buildTimeline>) {
  const navigate = useNavigate();
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    content: string;
  } | null>(null);

  const chartHeight = TOP_AXIS_HEIGHT + rows.length * (ROW_HEIGHT + ROW_GAP) + 20;
  const rangeMs = maxDate.getTime() - minDate.getTime();

  function dateToX(date: Date, chartWidth: number): number {
    return ((date.getTime() - minDate.getTime()) / rangeMs) * chartWidth;
  }

  return (
    <>
      {/* Chart */}
      <div className="overflow-x-auto">
        <div className="flex" style={{ minWidth: '800px' }}>
          {/* Labels column */}
          <div
            className="shrink-0"
            style={{ width: `${LABEL_WIDTH}px` }}
          >
            <div style={{ height: `${TOP_AXIS_HEIGHT}px` }} />
            {rows.map((row) => (
              <Button
                asChild
                variant="ghost"
                key={row.id}
                className="flex w-full justify-start truncate px-1 text-xs"
                style={{
                  height: `${ROW_HEIGHT}px`,
                  marginBottom: `${ROW_GAP}px`,
                }}
                title={row.label}

              >
                <Link to={`/applications/${row.id}`}><span className="truncate">{row.label}</span></Link>
              </Button>
            ))}
          </div>

          {/* SVG chart area */}
          <div className="flex-1 relative min-w-0">
            <svg
              width="100%"
              height={chartHeight}
              className="block"
              style={{ minWidth: '500px' }}
              viewBox={`0 0 1000 ${chartHeight}`}
              preserveAspectRatio="none"
            >
              {/* Vertical gridlines and labels */}
              {ticks.map((tick, i) => {
                const x = dateToX(tick.date, 1000 - CHART_PADDING_RIGHT);
                return (
                  <g key={i}>
                    <line
                      x1={x}
                      y1={TOP_AXIS_HEIGHT}
                      x2={x}
                      y2={chartHeight}
                      className="stroke-border"
                      strokeWidth="1"
                      strokeDasharray="4,4"
                    />
                    <text
                      x={x}
                      y={TOP_AXIS_HEIGHT - 8}
                      className="fill-muted-foreground"
                      fontSize="14"
                      textAnchor="middle"
                    >
                      {tick.label}
                    </text>
                  </g>
                );
              })}

              {/* Application bars */}
              {rows.map((row, rowIndex) => {
                const y =
                  TOP_AXIS_HEIGHT +
                  rowIndex * (ROW_HEIGHT + ROW_GAP);
                const chartW = 1000 - CHART_PADDING_RIGHT;

                return (
                  <g key={row.id}>
                    {/* Background track */}
                    <rect
                      x={0}
                      y={y + (ROW_HEIGHT - 12) / 2}
                      width={chartW}
                      height={12}
                      rx={3}
                      className="fill-muted"
                    />

                    {/* State segments (non-terminal only) */}
                    {row.segments.map((seg, si) => {
                      const sx = dateToX(seg.startDate, chartW);
                      const ex = dateToX(seg.endDate, chartW);
                      const w = Math.max(ex - sx, 3); // min 3px so tiny segments are visible

                      return (
                        <rect
                          key={si}
                          x={sx}
                          y={y + (ROW_HEIGHT - 12) / 2}
                          width={w}
                          height={12}
                          rx={
                            si === 0 && si === row.segments.length - 1
                              ? 3
                              : si === 0
                                ? 3
                                : si === row.segments.length - 1
                                  ? 3
                                  : 0
                          }
                          fill={seg.color}
                          className="cursor-pointer"
                          onMouseEnter={(e) => {
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            const days = Math.max(
                              1,
                              Math.round(
                                (seg.endDate.getTime() -
                                  seg.startDate.getTime()) /
                                  86400000,
                              ),
                            );
                            setTooltip({
                              x: rect.left + rect.width / 2,
                              y: rect.top,
                              content: `${STATE_LABELS[seg.state] || seg.state}: ${days} day${days !== 1 ? 's' : ''}\n${seg.startDate.toLocaleDateString()} – ${seg.endDate.toLocaleDateString()}`,
                            });
                          }}
                          onMouseLeave={() => setTooltip(null)}
                          onClick={() =>
                            navigate(`/applications/${row.id}`)
                          }
                        />
                      );
                    })}

                    {/* Terminal state marker (emoji/symbol at end of bar) */}
                    {(() => {
                      if (!row.terminal) return null;
                      const marker = TERMINAL_MARKERS[row.terminal.state];
                      if (!marker) return null;
                      const ex = dateToX(row.terminal.date, chartW);
                      const cx = Math.min(ex, chartW - 8);
                      return (
                        <text
                          x={cx}
                          y={y + ROW_HEIGHT / 2}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={row.terminal.color}
                          fontSize={row.terminal.state === 'GHOSTED' ? 16 : 14}
                          fontWeight="bold"
                          className="cursor-pointer"
                          onMouseEnter={(e) => {
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            setTooltip({
                              x: rect.left + rect.width / 2,
                              y: rect.top,
                              content: `${marker.label}: ${row.terminal!.date.toLocaleDateString()}`,
                            });
                          }}
                          onMouseLeave={() => setTooltip(null)}
                          onClick={() =>
                            navigate(`/applications/${row.id}`)
                          }
                        >
                          {marker.symbol}
                        </text>
                      );
                    })()}
                  </g>
                );
              })}

              {/* Today line */}
              {(() => {
                const now = new Date();
                if (
                  now >= minDate &&
                  now <= maxDate
                ) {
                  const x = dateToX(now, 1000 - CHART_PADDING_RIGHT);
                  return (
                    <line
                      x1={x}
                      y1={TOP_AXIS_HEIGHT}
                      x2={x}
                      y2={chartHeight}
                      className="stroke-primary"
                      strokeWidth="2"
                      strokeDasharray="6,3"
                      opacity={0.6}
                    />
                  );
                }
                return null;
              })()}
            </svg>
          </div>
        </div>
      </div>
      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 max-w-[90vw] w-56 break-words bg-popover text-popover-foreground text-xs px-3 py-2 rounded shadow-lg border border-border pointer-events-none whitespace-pre-line"
          style={{
            left: `${Math.min(Math.max(116, tooltip.x), window.innerWidth - 116)}px`,
            top: `${tooltip.y - 8}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          {tooltip.content}
        </div>
      )}
    </>
  );
}
