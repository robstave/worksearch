import { useState } from 'react';
import { companiesApi, type CompanyVisit } from '@/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';

export function Visits({ id, visits, onAdd }: { id: string; visits: CompanyVisit[]; onAdd: (v: CompanyVisit) => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const visit = await companiesApi.createVisit(id, { note: note.trim() || undefined, status: status || undefined });
      onAdd(visit);
      setOpen(false);
      setNote('');
      setStatus('');
      toast('Visit logged', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Failed to log visit', 'destructive'); }
    finally { setSaving(false); }
  }
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2><Button variant="ghost" className="min-h-10 px-1 text-lg" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          <span aria-hidden="true">{collapsed ? '▶' : '▼'}</span> Visit History
        </Button></h2>
        <Dialog open={open} onOpenChange={next => { if (!saving) setOpen(next); }}>
          <DialogTrigger asChild><Button variant="outline" className="min-h-10">Log Visit</Button></DialogTrigger>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle className="mb-4 text-xl font-semibold">Log Visit</DialogTitle>
            <form onSubmit={submit} className="space-y-4">
              <div><Label htmlFor="visit-status">Status (optional)</Label>
                <Select id="visit-status" value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="">Select status...</option><option value="no new jobs">No new jobs</option>
                  <option value="new jobs found">New jobs found</option><option value="no interest">No interest</option>
                </Select>
              </div>
              <div><Label htmlFor="visit-note">Note (optional)</Label><Textarea id="visit-note" value={note} onChange={e => setNote(e.target.value)} rows={3} placeholder="Add a note about this visit..." /></div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" type="button" className="min-h-10" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" className="min-h-10" disabled={saving}>Log Visit</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      {!collapsed && (visits.length ? <ul className="space-y-2">{visits.map(visit => <li key={visit.id} className="space-y-1 break-words rounded-md bg-surface p-3 text-sm">
        <time dateTime={visit.visitedAt} className="text-muted-foreground">{new Date(visit.visitedAt).toLocaleString()}</time>
        {visit.status && <p>{visit.status}</p>}{visit.note && <p>{visit.note}</p>}
      </li>)}</ul> : <EmptyState title="No visits logged yet" />)}
    </Card>
  );
}
