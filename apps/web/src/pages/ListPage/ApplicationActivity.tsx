import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { formatApplicationDate } from '@/lib/applicationDate';

type Stats = { applied: number; interviewed: number; passedOn: number };
type Day = { date: string; count: number; companies: string[] };

interface Props {
  stats: Stats | null;
  timeline: Day[];
  days: number;
  selectedDate: string;
  onDaysChange: (days: number) => void;
  onDateChange: (date: string) => void;
}

export function ApplicationActivity({ stats, timeline, days, selectedDate, onDaysChange, onDateChange }: Props) {
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const active = timeline.find(day => day.date === activeDay);
  const maximum = timeline.reduce((max, day) => Math.max(max, day.count), 1);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      {stats && (
        <dl className="mb-6 grid gap-2 sm:grid-cols-3 sm:gap-4">
          {([
            ['Applied', stats.applied, 'Total applications submitted'],
            ['Interviewed', stats.interviewed, 'Made it to screening+'],
            ['Passed On', stats.passedOn, 'Rejected, ghosted, or declined'],
          ] as const).map(([label, value, description]) => (
            <Card key={label} className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 p-3 sm:block sm:p-4">
              <dt className="text-sm font-medium">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
              <dd className="col-span-2 text-xs text-muted-foreground">{description}</dd>
            </Card>
          ))}
        </dl>
      )}
      {timeline.length > 0 && (
        <Card className="relative mb-6 p-4 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Applications Applied (Last {days} Days)</h2>
            <Select aria-label="Activity time range" value={days} onChange={event => onDaysChange(Number(event.target.value))} className="min-h-10 w-auto">
              <option value={30}>30 days</option>
              <option value={60}>60 days</option>
              <option value={90}>90 days</option>
              <option value={365}>1 year</option>
            </Select>
          </div>
          <div className="overflow-x-auto p-1">
            <div className={cn('flex h-16 min-w-full items-end', days <= 90 && 'gap-0.5')}>
              {timeline.map(day => {
                const bar = cn('block w-full rounded-t', day.count ? 'bg-primary' : 'bg-muted',
                  day.date === today && 'ring-2 ring-ring', day.date === selectedDate && 'ring-2 ring-warning');
                if (!day.count) return <span key={day.date} aria-hidden="true" className={cn(bar, 'h-0.5 min-w-px flex-1')} />;
                const label = formatApplicationDate(day.date, 'en-US', { month: 'short', day: 'numeric' });
                return (
                  <Button key={day.date} variant="ghost" aria-label={`${label}: ${day.count} applications`}
                    aria-pressed={selectedDate === day.date}
                    className="h-full min-w-10 flex-1 items-end rounded-none p-0"
                    onFocus={() => setActiveDay(day.date)} onBlur={() => setActiveDay(null)}
                    onMouseEnter={() => setActiveDay(day.date)} onMouseLeave={() => setActiveDay(null)}
                    onClick={() => onDateChange(selectedDate === day.date ? '' : day.date)}>
                    <span className={bar} style={{ height: Math.max(day.count / maximum * 64, 8) }} />
                  </Button>
                );
              })}
            </div>
          </div>
          {active && (
            <div role="tooltip" className="pointer-events-none absolute inset-x-4 bottom-24 z-10 mx-auto max-w-xs break-words rounded border bg-popover p-2 text-xs text-popover-foreground shadow">
              <p className="font-semibold">{formatApplicationDate(active.date)} · {active.count} applied</p>
              <p>{active.companies.join(', ')}</p>
            </div>
          )}
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>{formatApplicationDate(timeline[0].date, 'en-US', { month: 'short', day: 'numeric' })}</span>
            <span>Today</span>
          </div>
        </Card>
      )}
    </>
  );
}
