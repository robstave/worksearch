import { MatchPanel } from '@/components/MatchPanel';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { applicationsApi, type ApplicationDetail, type AppState } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useToast } from '@/components/ui/use-toast';
import { formatApplicationDate } from '@/lib/applicationDate';
import { STATE_CLASSES, STATE_LABELS } from '@/lib/stateColors';
import { ResumePanel } from '@/components/ResumePanel';
import { ApplicationFields } from './ApplicationPage/ApplicationFields';
import { TransitionHistory } from './ApplicationPage/TransitionHistory';
import { makeDraft, getJobPostingHref, type ApplicationDraft } from './ApplicationPage/applicationDraft';

const ALLOWED_TRANSITIONS: Record<AppState, AppState[]> = {
  INTERESTED: ['APPLIED', 'TRASH'],
  APPLIED: ['SCREENING', 'REJECTED', 'GHOSTED', 'TRASH'],
  SCREENING: ['INTERVIEW', 'REJECTED', 'GHOSTED', 'TRASH'],
  INTERVIEW: ['INTERVIEW_2', 'OFFER', 'REJECTED', 'GHOSTED', 'TRASH'],
  INTERVIEW_2: ['INTERVIEW_3', 'OFFER', 'REJECTED', 'GHOSTED', 'TRASH'],
  INTERVIEW_3: ['OFFER', 'REJECTED', 'GHOSTED', 'TRASH'],
  OFFER: ['ACCEPTED', 'DECLINED', 'REJECTED', 'GHOSTED'],
  ACCEPTED: [], DECLINED: [], REJECTED: [], GHOSTED: [], TRASH: [],
};

export function ApplicationPage() {
  const { id } = useParams<{ id: string }>();
  return <ApplicationRoute key={id} id={id} />;
}

function ApplicationRoute({ id }: { id?: string }) {
  const toast = useToast();
  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!id || id === 'new') return;
    let active = true;
    applicationsApi.get(id).then(result => { if (active) setApp(result); }).catch(err => {
      if (!active) return;
      const message = err instanceof Error ? err.message : 'Failed to load application';
      setError(message);
      toast(message, 'destructive');
    });
    return () => { active = false; };
  }, [id, toast]);

  if (error || !id) return <Card><PageHeader title="Application unavailable" description={error} />
    <Button asChild className="mt-4 min-h-10" variant="outline"><Link to="/applications/board">Back to Board</Link></Button>
  </Card>;
  if (id !== 'new' && !app) return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading application...</span>
      <Skeleton className="h-10 w-48" /><Skeleton className="h-80 w-full" />
    </div>
  );
  return <ApplicationEditor application={app} onRefresh={setApp} />;
}

interface EditorProps {
  application: ApplicationDetail | null;
  onRefresh: (app: ApplicationDetail) => void;
}

function ApplicationEditor({ application, onRefresh }: EditorProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const initialCompany = location.state as { companyId?: string; companyName?: string } | null;
  const [draft, setDraft] = useState(() => makeDraft(application, initialCompany?.companyId));
  const [editingResume, setEditingResume] = useState(false);
  const [editingUrl, setEditingUrl] = useState(false);
  const [saving, setSaving] = useState(false);

  function update<K extends keyof ApplicationDraft>(key: K, value: ApplicationDraft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
  }

  // The caller can keep an editor open after a failed write.
  async function mutate(action: () => Promise<void>, success: string, failure: string) {
    setSaving(true);
    try {
      await action();
      toast(success, 'success');
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : failure, 'destructive');
      return false;
    } finally {
      setSaving(false);
    }
  }

  function save(initialState?: AppState, closeAfter = false) {
    const jobTitle = draft.jobTitle.trim();
    if (!jobTitle) return toast('Job title is required', 'destructive');
    const url = draft.jobReqUrl.trim();
    const changed = url !== (application?.jobReqUrl?.trim() || '');
    const href = url ? getJobPostingHref(url) : null;
    if (changed && url && !href) return toast('Enter a valid job posting URL, such as https://example.com/jobs.', 'destructive');
    if (!application && !draft.companyId) return toast('Company is required', 'destructive');

    const salaryRange = draft.salaryRange.trim() || null;
    const salaryRequirements = draft.salaryRequirements.trim() || null;
    const fields = {
      jobDescriptionMd: draft.description, otherNotesMd: draft.otherNotes,
      resumeId: application && draft.resumeId === (application.resumeId ?? '') ? undefined : draft.resumeId || null,
      jobTitle, workLocation: draft.workLocation || undefined,
      easyApply: draft.easyApply, coverLetter: draft.coverLetter, hot: draft.hot, shady: draft.shady, longShot: draft.longShot,
      securityClearance: draft.securityClearance,
    };
    return mutate(async () => {
      if (!application) {
        const created = await applicationsApi.create({
          ...fields, companyId: draft.companyId, jobReqUrl: href ?? undefined, salaryRange: salaryRange ?? undefined,
          salaryRequirements: salaryRequirements ?? undefined,
          initialState, appliedAt: initialState === 'APPLIED' ? draft.appliedAt : undefined,
        });
        if (draft.tags.length) await applicationsApi.update(created.id, { tags: draft.tags });
        navigate('/applications/list');
      } else {
        await applicationsApi.update(application.id, {
          ...fields, jobReqUrl: changed ? href : undefined,
          salaryRange: salaryRange === (application.salaryRange ?? null) ? undefined : salaryRange,
          salaryRequirements: salaryRequirements === (application.salaryRequirements ?? null) ? undefined : salaryRequirements,
          appliedAt: draft.appliedAt || undefined, tags: draft.tags,
        });
        if (closeAfter) navigate('/applications/list');
        else {
          const refreshed = await applicationsApi.get(application.id);
          onRefresh(refreshed);
          setDraft(current => ({
            ...current, resumeId: refreshed.resumeId ?? '', jobReqUrl: refreshed.jobReqUrl ?? '',
            salaryRequirements: refreshed.salaryRequirements ?? '', salaryRange: refreshed.salaryRange ?? '',
          }));
          setEditingUrl(false);
        }
      }
    }, application ? 'Application saved.' : 'Application created.', 'Failed to save application');
  }

  function move(toState: AppState) {
    if (!application) return;
    return mutate(async () => {
      let transitionedAt: string | undefined;
      if (toState === 'GHOSTED' && application.appliedAt) {
        const date = new Date(application.appliedAt);
        date.setDate(date.getDate() + 30);
        transitionedAt = date.toISOString();
      }
      if (toState === 'REJECTED') {
        const cutoff = new Date();
        cutoff.setMonth(cutoff.getMonth() - 3);
        if (new Date(application.createdAt) < cutoff) transitionedAt = application.appliedAt ?? application.createdAt;
      }
      await applicationsApi.move(application.id, toState, { transitionedAt });
      onRefresh(await applicationsApi.get(application.id));
    }, `Moved to ${STATE_LABELS[toState]}.`, 'Failed to move application');
  }

  async function reset() {
    if (!application || !await requestConfirmation({
      title: 'Reset this application?', confirmLabel: 'Reset',
      description: 'This deletes all transitions except the first and restores the state from that transition. This cannot be undone.',
    })) return;
    await mutate(async () => {
      await applicationsApi.reset(application.id);
      onRefresh(await applicationsApi.get(application.id));
    }, 'Application reset.', 'Failed to reset application');
  }

  async function remove() {
    if (!application || !await requestConfirmation({ title: 'Delete this application?', description: 'This cannot be undone.' })) return;
    await mutate(async () => {
      await applicationsApi.delete(application.id);
      navigate('/applications/board');
    }, 'Application deleted.', 'Failed to delete application');
  }

  const moves = application ? ALLOWED_TRANSITIONS[application.currentState] : [];
  return (
    <div className="space-y-4">
      {confirmationDialog}
      <Button variant="link" className="min-h-10 px-0" asChild><Link to="/applications/board">← Back to Board</Link></Button>
      <Card>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <PageHeader className="min-w-0 wrap-anywhere" title={application
            ? <Link className="inline-block min-h-10 hover:underline focus-visible:outline-ring" to={`/companies/${application.company.id}`}>{application.company.name}</Link>
            : 'New Application'}>
            {application && <div className="flex flex-wrap items-center gap-2">
              <Badge className={STATE_CLASSES[application.currentState]}>{STATE_LABELS[application.currentState]}</Badge>
              {application.appliedAt && <span className="text-sm text-muted-foreground">Applied {formatApplicationDate(application.appliedAt)}</span>}
            </div>}
          </PageHeader>
          {application && <Button variant="secondary" className="min-h-10" onClick={() => navigate('/events/new', {
            state: { applicationId: application.id, companyId: application.company.id, companyName: application.company.name,
              applicationTitle: `${application.company.name} — ${application.jobTitle}` },
          })}>📅 Add Event</Button>}
        </div>
        <ResumePanel application={{ onEditing: setEditingResume, id: application?.id, linkedId: application?.resumeId, selection: draft.resumeId,
          onSelect: id => update('resumeId', id), onSave: resume => {
            update('resumeId', resume.id);
            if (application) applicationsApi.get(application.id).then(onRefresh).catch(() => toast('Reload to check match status.', 'destructive'));
          } }} disabled={saving} />
        {application ? <MatchPanel app={application} refresh={onRefresh} dirty={saving || editingResume || draft.resumeId !== (application.resumeId ?? '') ||
          draft.description !== application.jobDescriptionMd || draft.otherNotes !== (application.otherNotesMd ?? '')} />
          : <p className="my-4 text-sm text-muted-foreground">Save the application before scoring a match.</p>}
        <ApplicationFields draft={draft} update={update} application={application} companyName={initialCompany?.companyName}
          saving={saving} editingUrl={editingUrl} setEditingUrl={setEditingUrl} />
        {moves.length > 0 && <fieldset className="mt-6 flex flex-wrap gap-2">
          <legend className="mb-2 text-sm font-medium">Move to</legend>
          {moves.map(state => <Button key={state} variant="outline" className={`min-h-10 hover:opacity-80 ${STATE_CLASSES[state]}`}
            disabled={saving} onClick={() => move(state)}>{STATE_LABELS[state]}</Button>)}
        </fieldset>}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          {application && <Button className="min-h-10" variant="destructive" onClick={remove} disabled={saving}>Delete Application</Button>}
          <div className="ml-auto flex flex-wrap gap-2">
            <Button className="min-h-10" asChild variant="outline"><Link to="/applications/board">Cancel</Link></Button>
            <Button className="min-h-10" variant="secondary" disabled={saving} onClick={() => save(application ? undefined : 'INTERESTED')}>
              {saving ? 'Saving...' : application ? 'Save' : 'Save as Interested'}
            </Button>
            <Button className="min-h-10" disabled={saving} onClick={() => save(application ? undefined : 'APPLIED', !!application)}>
              {saving ? 'Saving...' : application ? 'Save & Close' : 'Create Application'}
            </Button>
          </div>
        </div>
        {application && <TransitionHistory application={application} saving={saving} onReset={reset}
          onSave={(id, date, note) => mutate(async () => {
            await applicationsApi.updateTransition(application.id, id, {
              transitionedAt: new Date(date).toISOString(), note: note.trim() || undefined,
            });
            onRefresh(await applicationsApi.get(application.id));
          }, 'Transition saved.', 'Failed to update transition')} />}
      </Card>
    </div>
  );
}
