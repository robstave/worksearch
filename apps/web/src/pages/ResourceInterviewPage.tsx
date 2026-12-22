import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { interviewsApi } from '../api';
import type { Interview } from '../api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export function ResourceInterviewPage() {
  const { id } = useParams();
  return id ? <InterviewEditor key={id} id={id} /> : null;
}

function InterviewEditor({ id }: { id: string }) {
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();

  const navigate = useNavigate();
  const isNew = id === 'new';

  const [interview, setInterview] = useState<Interview | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [storyMd, setStoryMd] = useState('');
  const [notesMd, setNotesMd] = useState('');

  function withPendingTag() {
    const tag = tagInput.trim();
    return tag && !tags.includes(tag) ? [...tags, tag] : tags;
  }

  function addTag() {
    setTags(withPendingTag());
    setTagInput('');
  }

  useEffect(() => {
    if (isNew || !id) return;
    let current = true;
    interviewsApi.get(id).then(item => {
      if (!current) return;
      setInterview(item);
      setTitle(item.title);
      setTags(item.tags);
      setStoryMd(item.storyMd);
      setNotesMd(item.notesMd);
    }).catch(err => {
      if (current) toast(err instanceof Error ? err.message : 'Failed to load interview', 'destructive');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id, isNew, toast]);

  const handleSave = async () => {
    if (!title.trim()) {
      toast('Title is required', 'destructive');
      return;
    }

    setSaving(true);
    try {
      const draft = { title: title.trim(), tags: withPendingTag(), storyMd, notesMd };
      if (isNew) await interviewsApi.create(draft);
      else if (id) await interviewsApi.update(id, draft);
      toast('Interview saved', 'success');
      navigate('/resources/interviews');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save', 'destructive');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id || isNew) return;
    if (!await requestConfirmation({
      title: 'Delete this interview?',
      description: 'This cannot be undone.',
    })) return;

    setSaving(true);
    try {
      await interviewsApi.delete(id);
      toast('Interview deleted', 'success');
      navigate('/resources/interviews');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete', 'destructive');
      setSaving(false);
    }
  };

  if (!loading && !isNew && !interview) return <Link to="/resources/interviews">← Back to Interviews</Link>;
  if (loading) return <div role="status" aria-label="Loading interview"><Skeleton className="h-64" /></div>;

  return (
    <div className="min-w-0 space-y-4">
      {confirmationDialog}
      <Button asChild variant="link" className="min-h-10 px-0"><Link to="/resources/interviews">← Back to Interviews</Link></Button>
      <Card className="space-y-6">
        <PageHeader className="wrap-anywhere" title={isNew ? 'New Interview' : interview?.title} />
        {interview && <p className="text-sm text-muted-foreground">
          Created {new Date(interview.createdAt).toLocaleString()} · Updated {new Date(interview.updatedAt).toLocaleString()}
        </p>}
        <div className="space-y-1">
          <Label htmlFor="interview-title">Title *</Label>
          <Input id="interview-title" required value={title} onChange={event => setTitle(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="interview-tag">Tags</Label>
          {tags.length > 0 && (
            <ul aria-label="Interview tags" className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <li key={tag} className="max-w-full">
                  <Badge className="items-center gap-1 py-0 pr-0">
                    <span className="min-w-0 wrap-anywhere">{tag}</span>
                    <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label={`Remove tag ${tag}`}
                      onClick={() => setTags(tags.filter(item => item !== tag))}>×</Button>
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Input id="interview-tag" className="min-h-10" value={tagInput} onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
              placeholder="Add tag and press Enter" />
            <Button type="button" variant="secondary" className="min-h-10" onClick={addTag}>Add</Button>
          </div>
        </div>
        <MarkdownField label="Story" value={storyMd} onChange={setStoryMd} startEditing={isNew} />
        <MarkdownField label="Notes" value={notesMd} onChange={setNotesMd} startEditing={isNew} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {!isNew && <Button variant="destructive" className="min-h-10" onClick={handleDelete} disabled={saving}>Delete Interview</Button>}
          <div className="ml-auto flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-10"><Link to="/resources/interviews">Cancel</Link></Button>
            <Button className="min-h-10" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : isNew ? 'Create Interview' : 'Save Changes'}</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function MarkdownField({ label, value, onChange, startEditing }: {
  label: string; value: string; onChange: (text: string) => void; startEditing: boolean;
}) {
  const [editing, setEditing] = useState(startEditing);
  const action = editing ? 'Preview' : 'Edit';
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={editing ? label : undefined}>{label}</Label>
        <Button variant="ghost" aria-label={`${action} ${label}`} onClick={() => setEditing(!editing)}>{action}</Button>
      </div>
      {editing ? (
        <Textarea id={label} value={value} onChange={event => onChange(event.target.value)}
          rows={label === 'Story' ? 12 : 6} className="font-mono" placeholder="Markdown supported" />
      ) : (
        <div className="prose prose-sm max-w-full overflow-x-auto wrap-anywhere rounded-md border bg-surface p-4 dark:prose-invert">
          {value ? <ReactMarkdown skipHtml disallowedElements={['img']}>{value}</ReactMarkdown> : <p>No {label.toLowerCase()} yet.</p>}
        </div>
      )}
    </div>
  );
}
