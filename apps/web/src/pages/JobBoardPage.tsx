import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { jobBoardsApi } from '../api';
import type { JobBoard } from '../api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export function JobBoardPage() {
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [jobBoard, setJobBoard] = useState<JobBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // Form state
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [notesMd, setNotesMd] = useState('');
  const [isNotesEditing, setIsNotesEditing] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        if (!isNew && id) {
          const jb = await jobBoardsApi.get(id);
          setJobBoard(jb);
          setName(jb.name);
          setLink(jb.link || '');
          setNotesMd(jb.notesMd);
          setIsNotesEditing(false);
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to load data', 'destructive');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id, isNew, toast]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast('Name is required', 'destructive');
      return;
    }

    setSaving(true);

    try {
      if (isNew) {
        await jobBoardsApi.create({
          name: name.trim(),
          link: link.trim() || undefined,
          notesMd,
        });
        toast('Job Board saved', 'success');
        navigate('/job-boards');
      } else if (id) {
        await jobBoardsApi.update(id, {
          name: name.trim(),
          link: link.trim() || undefined,
          notesMd,
        });
        toast('Job Board saved', 'success');
        navigate('/job-boards');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save', 'destructive');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id || isNew) return;
    if (!await requestConfirmation({
      title: 'Delete this job board?',
      description: 'This cannot be undone.',
    })) return;

    setSaving(true);
    try {
      await jobBoardsApi.delete(id);
      toast('Job Board deleted', 'success');
      navigate('/job-boards');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete', 'destructive');
      setSaving(false);
    }
  };

  if (loading) return <div role="status" aria-label="Loading job board"><Skeleton className="h-64" /></div>;

  return (
    <div className="min-w-0 space-y-4">
      {confirmationDialog}
      <Button asChild variant="link" className="min-h-10 px-0"><Link to="/job-boards">← Back to Job Boards</Link></Button>
      <Card className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PageHeader className="break-words" title={isNew ? 'New Job Board' : jobBoard?.name} />
          {!isNew && jobBoard?.link && <Button asChild variant="link" className="min-h-10"><a href={jobBoard.link} target="_blank" rel="noopener noreferrer">Open Link ↗</a></Button>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="resource-name">Name *</Label>
          <Input id="resource-name" value={name} aria-required="true" onChange={event => setName(event.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="resource-link">Link</Label>
          <Input id="resource-link" value={link} onChange={event => setLink(event.target.value)} placeholder="https://..." />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor={isNew || isNotesEditing ? 'resource-notes' : undefined}>Notes</Label>
            {!isNew && <Button variant="ghost" className="min-h-10" onClick={() => setIsNotesEditing(!isNotesEditing)}>
              {isNotesEditing ? 'Preview' : 'Edit'}
            </Button>}
          </div>
          {isNew || isNotesEditing ? (
            <Textarea id="resource-notes" value={notesMd} onChange={event => setNotesMd(event.target.value)}
              rows={12} className="font-mono" placeholder="Add notes (Markdown supported)" />
          ) : (
            <div className="prose prose-sm min-h-48 max-w-full overflow-x-auto break-words rounded-md border bg-surface p-4 dark:prose-invert">
              {notesMd ? <ReactMarkdown>{notesMd}</ReactMarkdown> : <p className="text-muted-foreground">No notes yet. Click Edit to add some.</p>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {!isNew && <Button variant="destructive" className="min-h-10" onClick={handleDelete} disabled={saving}>Delete Job Board</Button>}
          <div className="ml-auto flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-10"><Link to="/job-boards">Cancel</Link></Button>
            <Button className="min-h-10" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : isNew ? 'Create Job Board' : 'Save Changes'}</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
