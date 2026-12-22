import { useRef, useState } from 'react';
import { applicationsApi, matchApi, type ApplicationDetail, type MatchPreview } from '@/api';
import { useAuth } from '@/auth';
import { MatchScore } from './MatchScore';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { useToast } from './ui/use-toast';

const fields = [
  ['resume', 'Resume'], ['jobDescriptionMd', 'Job Description'],
  ['otherNotesMd', 'Other Notes'], ['jobProfileMd', 'Job Profile'],
] as const;

function ReviewField({ label, value, change }: { label: string; value: string; change: (text: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = 'review-' + label.replaceAll(' ', '-');
  function mask() {
    const area = ref.current!;
    const { selectionStart: start, selectionEnd: end } = area;
    change(value.slice(0, start) + '█'.repeat(end - start) + value.slice(end));
    area.focus();
  }
  return <div>
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Button variant="link" onClick={mask} disabled={!value} aria-label={'Mask selected text in ' + label}>Mask selection</Button>
    </div>
    <Textarea ref={ref} id={id} rows={value ? 5 : 2} value={value} readOnly placeholder="Empty" />
  </div>;
}

export function MatchPanel({ app, dirty, refresh }: {
  app: ApplicationDetail; dirty: boolean; refresh: (app: ApplicationDetail) => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [review, setReview] = useState<MatchPreview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hint = dirty ? 'Save or close your edits before scoring.' :
    !app.resumeId || !app.jobDescriptionMd.trim() ? 'Save a resume and Job Description before scoring.' : '';

  async function run() {
    if (busy || hint) return;
    setBusy(true);
    setError('');
    try {
      if (!review) setReview(await matchApi.preview(app.id));
      else {
        const latest = await matchApi.score(app.id, review);
        setReview(undefined);
        refresh({ ...app, ...latest, matchStale: false });
        toast('Match saved.', 'success');
        try { refresh(await applicationsApi.get(app.id)); }
        catch { setError('Match saved. Reload to check for subsequent changes.'); }
      }
    } catch (err) {
      setReview(undefined);
      setError(err instanceof Error ? err.message : 'Could not score match. Review again.');
    } finally { setBusy(false); }
  }

  return <section className="my-5 space-y-2 rounded-md border border-border p-4">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="font-semibold">{app.matchScore == null ? 'Not scored' : 'Match'}</h2>
      {app.matchScore != null && <MatchScore score={app.matchScore} stale={app.matchStale} />}
      {app.matchScoredAt && <time className="text-sm text-muted-foreground" dateTime={app.matchScoredAt}>{new Date(app.matchScoredAt).toLocaleString()}</time>}
      {app.matchStale && <span className="text-sm text-muted-foreground">Inputs or rubric changed</span>}
      {(user?.role === 'admin' || user?.role === 'aiuser') && <>
        <Button variant="outline" disabled={!!hint || busy} onClick={run}>
          {busy ? 'Working…' : app.matchScore == null ? 'Score match' : 'Rescore'}
        </Button>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      </>}
    </div>
    {app.scoreNotesMd && <><h3 className="font-medium">Score Notes</h3>
      <p className="whitespace-pre-wrap wrap-anywhere">{app.scoreNotesMd}</p></>}
    {error && <p role="alert">{error}</p>}
    <Dialog open={!!review} onOpenChange={open => { if (!open && !busy) setReview(undefined); }}>
      {review && <DialogContent className="max-w-2xl space-y-3">
        <DialogTitle className="text-lg font-semibold">Review before sending to Google Gemini</DialogTitle>
        <DialogDescription>Check all four fields. Automatic contact removal can miss private details.
          Select text and mask it here, or cancel to edit the originals. WorkSearch saves these copies with the result.</DialogDescription>
        <fieldset disabled={busy}>
          {fields.map(([key, label]) => <ReviewField key={key} label={label} value={review.inputs[key]}
            change={text => setReview({ ...review, inputs: { ...review.inputs, [key]: text } })} />)}
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => setReview(undefined)}>Cancel</Button>
          <Button disabled={busy || !!hint} onClick={run}>{busy ? 'Scoring…' : 'Run match'}</Button>
        </div>
      </DialogContent>}
    </Dialog>
  </section>;
}
