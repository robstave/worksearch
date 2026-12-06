import { useState } from 'react';
import type { ApplicationDetail } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { STATE_CLASSES, STATE_LABELS } from '@/lib/stateColors';

type Transition = ApplicationDetail['transitions'][number];
interface HistoryProps {
  application: ApplicationDetail;
  saving: boolean;
  onReset: () => void;
  onSave: (id: string, date: string, note: string) => Promise<boolean>;
}

export function TransitionHistory({ application, saving, onReset, onSave }: HistoryProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');

  function edit(transition: Transition) {
    setDate(new Date(transition.transitionedAt).toISOString().slice(0, 16));
    setNote(transition.note ?? '');
    setEditing(transition.id);
  }

  function setPreset(base: string | Date, months = 0) {
    const next = new Date(base);
    if (months) next.setMonth(next.getMonth() + months);
    setDate(next.toISOString().slice(0, 16));
  }

  const { appliedAt, transitions } = application;
  return (
    <section aria-labelledby="history-title" className="mt-8 space-y-4 border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="history-title" className="text-lg font-semibold">Transition History</h2>
        {transitions.length > 1 && <Button variant="outline" className="min-h-10" onClick={onReset} disabled={saving}>Reset to First State</Button>}
      </div>
      {transitions.length === 0 ? <EmptyState title="No transitions yet" /> : (
        <ul className="divide-y divide-border rounded-md border border-border bg-surface">
          {transitions.map(t => (
            <li key={t.id} className="min-w-0 space-y-3 p-4">
              <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="space-y-2">
                  <time className="text-sm text-muted-foreground" dateTime={t.transitionedAt}>{new Date(t.transitionedAt).toLocaleString()}</time>
                  <div className="flex flex-wrap items-center gap-2">
                    {t.fromState && <>
                      <Badge className={STATE_CLASSES[t.fromState]}>{STATE_LABELS[t.fromState]}</Badge>
                      <span aria-label="to">→</span>
                    </>}
                    <Badge className={STATE_CLASSES[t.toState]}>{STATE_LABELS[t.toState]}</Badge>
                  </div>
                  {t.note && editing !== t.id && <p className="wrap-anywhere text-sm">{t.note}</p>}
                </div>
                {editing !== t.id && <Button variant="outline" className="min-h-10 justify-self-start" onClick={() => edit(t)}>Edit</Button>}
              </div>
              {editing === t.id && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="transition-date">Transition date</Label>
                    <Input id="transition-date" className="min-h-10" type="datetime-local" value={date} onChange={e => setDate(e.target.value)} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" className="min-h-10" title="Set to today" onClick={() => setPreset(new Date())}>Today</Button>
                    {appliedAt && <>
                      <Button variant="secondary" className="min-h-10" title="Set to application date" onClick={() => setPreset(appliedAt)}>App Date</Button>
                      <Button variant="secondary" className="min-h-10" title="1 month after application" onClick={() => setPreset(appliedAt, 1)}>+1mo</Button>
                      <Button variant="secondary" className="min-h-10" title="2 months after application (typical ghosting timeframe)" onClick={() => setPreset(appliedAt, 2)}>+2mo</Button>
                    </>}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="transition-note">Note</Label>
                    <Input id="transition-note" className="min-h-10" value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button className="min-h-10" disabled={saving} onClick={async () => {
                      if (await onSave(t.id, date, note)) setEditing(null);
                    }}>Save</Button>
                    <Button className="min-h-10" variant="outline" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
