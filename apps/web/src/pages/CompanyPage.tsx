import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { companiesApi, applicationsApi } from '../api';
import type { CompanyDetail, CompanyVisit } from '../api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { Applications } from './CompanyPage/Applications';
import { Visits } from './CompanyPage/Visits';

export function CompanyPage() {
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [visits, setVisits] = useState<CompanyVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // Form state
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [notesMd, setNotesMd] = useState('');
  const [star, setStar] = useState(false);
  const [revisit, setRevisit] = useState(false);
  const [isNotesEditing, setIsNotesEditing] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  useEffect(() => {
    const loadData = async () => {
      if (!id || isNew) {
        setLoading(false);
        return;
      }

      try {
        const [companyData, visitsData] = await Promise.all([
          companiesApi.get(id),
          companiesApi.getVisits(id),
        ]);
        setCompany(companyData);
        setVisits(visitsData);
        setName(companyData.name);
        setWebsite(companyData.website || '');
        setNotesMd(companyData.notesMd || '');
        setStar(companyData.star);
        setRevisit(companyData.revisit);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to load company', 'destructive');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id, isNew, toast]);

  const saveCompany = async (): Promise<{ id: string; name: string } | null> => {
    if (!name.trim()) return null;

    setSaving(true);
    try {
      let websiteUrl = website.trim();
      if (websiteUrl && !websiteUrl.startsWith('http://') && !websiteUrl.startsWith('https://')) {
        websiteUrl = 'https://' + websiteUrl;
      }

      if (isNew) {
        const newCompany = await companiesApi.create({
          name: name.trim(),
          website: websiteUrl || undefined,
          notesMd,
          star,
          revisit,
        });
        toast('Company saved', 'success');
        setIsNotesEditing(false);
        return { id: newCompany.id, name: newCompany.name };
      } else if (id) {
        const updated = await companiesApi.update(id, {
          name: name.trim(),
          website: websiteUrl || undefined,
          notesMd,
          star,
          revisit,
        });
        setCompany(prev => prev ? { ...prev, ...updated } : null);
        toast('Company saved', 'success');
        setIsNotesEditing(false);
        return { id: updated.id, name: updated.name };
      }
      return null;
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save company', 'destructive');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const savedCompany = await saveCompany();
    if (savedCompany && isNew) {
      navigate(`/companies/${savedCompany.id}`);
    }
  };

  const handleSaveAndAddApplication = async () => {
    const savedCompany = await saveCompany();
    if (savedCompany) {
      navigate('/applications/new', { state: { companyId: savedCompany.id, companyName: savedCompany.name } });
    }
  };

  const handleDelete = async () => {
    if (!id || isNew) return;
    if (!await requestConfirmation({
      title: 'Delete this company?',
      description: 'This will also delete all applications for this company.',
    })) return;

    try {
      await companiesApi.delete(id);
      toast('Company deleted', 'success');
      navigate('/companies');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete company', 'destructive');
    }
  };

  async function toggleHot(app: CompanyDetail['applications'][number]) {
    if (!company) return;
    try {
      await applicationsApi.update(app.id, { hot: !app.hot });
      setCompany(await companiesApi.get(company.id));
      toast('Application updated', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Failed to update application', 'destructive'); }
  }

  if (loading) return <div role="status" aria-label="Loading company"><Skeleton className="h-64" /></div>;
  if (!isNew && !company) return <EmptyState title="Company not found">
    <Button asChild variant="link" className="min-h-10"><Link to="/companies">Back to Companies</Link></Button>
  </EmptyState>;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {confirmationDialog}
      <Button asChild variant="link" className="min-h-10 px-0"><Link to="/companies">← Back to Companies</Link></Button>
      <PageHeader title={isNew ? 'Add Company' : 'Company Details'} />
      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor="company-name">Company Name</Label><Input id="company-name" value={name} onChange={e => setName(e.target.value)} /></div>
          <div><Label htmlFor="company-website">Website</Label><Input id="company-website" value={website} onChange={e => setWebsite(e.target.value)} placeholder="www.example.com" /></div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6">
          <Label className="flex min-h-10 cursor-pointer items-center gap-2" title="Mark companies you like">
            <Input type="checkbox" checked={star} onChange={e => setStar(e.target.checked)} className="size-4 p-0 accent-primary" /> ⭐ Star this company
          </Label>
          <Label className="flex min-h-10 cursor-pointer items-center gap-2" title="Companies to check back on later">
            <Input type="checkbox" checked={revisit} onChange={e => setRevisit(e.target.checked)} className="size-4 p-0 accent-primary" /> 🚩 Flag to revisit
          </Label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" className="min-h-10" onClick={handleSave} disabled={saving || !name.trim()}>{saving ? 'Saving...' : 'Save'}</Button>
          <Button className="min-h-10" onClick={handleSaveAndAddApplication} disabled={saving || !name.trim()}>Save &amp; Add Application</Button>
          {!isNew && <div className="relative ml-auto">
            <Button variant="outline" size="icon" className="size-10" aria-expanded={showMoreActions} aria-label="More actions" onClick={() => setShowMoreActions(!showMoreActions)}>⋯</Button>
            {showMoreActions && <div className="absolute right-0 z-10 mt-1 w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-lg">
              <Button variant="ghost" className="min-h-10 w-full justify-start" onClick={() => { setShowMoreActions(false); navigate('/events/new', { state: { companyId: company?.id, companyName: company?.name } }); }}>Add Event</Button>
              <Button variant="destructive" className="min-h-10 w-full justify-start" onClick={() => { setShowMoreActions(false); void handleDelete(); }}>Delete Company</Button>
            </div>}
          </div>}
        </div>
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Notes</h2>
          <Button variant="ghost" className="min-h-10" onClick={() => setIsNotesEditing(!isNotesEditing)}>{isNotesEditing ? 'Preview' : 'Edit'}</Button>
        </div>
        {isNotesEditing ? <Textarea aria-label="Company notes" value={notesMd} onChange={e => setNotesMd(e.target.value)} rows={10} className="font-mono"
          placeholder="Add notes about this company (Markdown supported)..." /> :
          notesMd ? <div className="prose dark:prose-invert max-w-none overflow-x-auto break-words"><ReactMarkdown>{notesMd}</ReactMarkdown></div> :
          <p className="text-sm text-muted-foreground">No notes yet. Click “Edit” to add notes.</p>}
      </Card>
      {!isNew && company && <Applications company={company} toggleHot={toggleHot} />}
      {!isNew && id && <Visits id={id} visits={visits} onAdd={visit => setVisits(prev => [visit, ...prev])} />}
    </div>
  );
}
