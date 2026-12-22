import { useEffect, useState } from 'react';
import { resumesApi, type ResumeSummary, type SavedResume } from '@/api';
import { scrubResume } from '@/lib/resume';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select } from './ui/select';
import { Skeleton } from './ui/skeleton';
import { Textarea } from './ui/textarea';
import { EmptyState } from './ui/empty-state';
import { useToast } from './ui/use-toast';

type ApplicationLink = {
  id?: string;
  linkedId?: string | null;
  selection: string;
  onEditing: (open: boolean) => void;
  onSelect: (id: string) => void;
  onSave: (summary: ResumeSummary) => void;
};

export function ResumePanel({ application, disabled, onSaved }: { application?: ApplicationLink; disabled?: boolean; onSaved?: () => void }) {
  const toast = useToast();
  const [items, setItems] = useState<ResumeSummary[]>([]);
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState<SavedResume | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const selection = application?.selection ?? selected;
  useEffect(() => {
    let active = true;
    resumesApi.list().then(list => { if (active) setItems(list); })
      .catch(() => { if (active) setNotice('Could not load resumes. Reload to try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function open() {
    setBusy(true);
    setNotice('');
    try { setDraft(await resumesApi.get(selection)); application?.onEditing(true); }
    catch { setNotice('Could not open this resume.'); }
    finally { setBusy(false); }
  }

  async function importPdf(file: File) {
    setBusy(true);
    setNotice('');
    try {
      const { extractPdf } = await import('@/lib/pdfText');
      const text = await extractPdf(file);
      if (!text) throw new Error();
      setDraft(current => current && { ...current, text });
    } catch {
      setNotice('Could not read text from this PDF. For scanned or unreadable files, paste the text below.');
    } finally { setBusy(false); }
  }

  async function save() {
    if (!draft) return;
    setBusy(true);
    try {
      const result = draft.id ? await resumesApi.update(draft, application?.id)
        : await resumesApi.create({ key: draft.key, text: draft.text });
      setItems(list => [...list.filter(item => item.id !== result.id), result].sort((a,b) => a.key.localeCompare(b.key)));
      setSelected(result.id);
      application?.onSave(result);
      onSaved?.();
      setDraft(null); application?.onEditing(false);
      setNotice('');
      toast(application ? 'Linked resume saved: ' + result.key : 'Resume saved.', 'success');
    } catch (err) { setNotice(err instanceof Error ? err.message : 'Could not save this resume.'); }
    finally { setBusy(false); }
  }

  return <fieldset disabled={disabled || busy} className="space-y-3">
    <legend className="font-semibold">Resume</legend>
    {loading ? <Skeleton className="h-10 w-full" /> : <>
      {!application && !items.length && !draft && !notice && <EmptyState title="No resumes yet" description="Add a resume to use on your applications." />}
      <Label htmlFor="resume-selection">Saved resume</Label>
      <Select id="resume-selection" disabled={!!draft} value={selection} onChange={e => {
        setNotice('');
        if (application) application.onSelect(e.target.value);
        else setSelected(e.target.value);
      }}>
        <option value="">None</option>
        {items.map(item => <option key={item.id} value={item.id}>{item.key}</option>)}
      </Select>
      {!draft && <div className="flex flex-wrap gap-2">
        {!application && <Button type="button" onClick={() => {
          setNotice(''); setDraft({ id: '', revision: '', key: '', text: '' });
        }}>Add resume</Button>}
        {selection && (!application || selection === application.linkedId) &&
          <Button type="button" variant="outline" onClick={open}>Open resume</Button>}
        {application && selection && selection !== application.linkedId &&
          <p>Save the application to link and edit this resume.</p>}
      </div>}
    </>}
    {draft && <div className="space-y-3">
      <Label htmlFor="resume-key">Resume key</Label>
      <Input id="resume-key" maxLength={100} value={draft.key} onChange={e => setDraft({ ...draft, key: e.target.value })} />
      <Label htmlFor="resume-pdf">Read text from a PDF on this device</Label>
      <Input id="resume-pdf" type="file" accept="application/pdf,.pdf" onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void importPdf(file);
      }} />
      <Label htmlFor="resume-text">Resume text</Label>
      <Textarea id="resume-text" rows={12} placeholder="Paste or edit your resume here" value={draft.text}
        onChange={e => setDraft({ ...draft, text: e.target.value })} />
      <p>Scrubbing replaces common email addresses and North American phone numbers. Review the text for missed identifiers.</p>
      {application && <p>If another application uses this resume, saving creates a copy linked only to this application.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => {
          setDraft({ ...draft, text: scrubResume(draft.text) }); setNotice('Review the edited text before saving.');
        }}>Scrub email and phone</Button>
        <Button type="button" disabled={!draft.key.trim() || !draft.text.trim()} onClick={save}>Save resume</Button>
        <Button type="button" variant="outline" onClick={() => { setDraft(null); application?.onEditing(false); setNotice(''); }}>Cancel</Button>
      </div>
    </div>}
    {notice && <p role="status">{notice}</p>}
  </fieldset>;
}
