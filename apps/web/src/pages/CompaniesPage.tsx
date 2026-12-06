import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { companiesApi, type CompanyListItem } from '@/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useToast } from '@/components/ui/use-toast';
import { CompanyResults, type Flag, type SortField } from './CompaniesPage/CompanyResults';

const limit = 20;
type Filter = 'star' | 'revisit' | '';

export function CompaniesPage() {
  const toast = useToast();
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const [companies, setCompanies] = useState<CompanyListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState<CompanyListItem | null>(null);
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    companiesApi.list({ search: search || undefined, filter: filter || undefined, sort: sortField, order, page, limit })
      .then(result => {
        if (!active) return;
        setCompanies(result.items);
        setTotalPages(result.totalPages);
        setTotal(result.total);
        setLoadFailed(false);
      }).catch(err => {
        if (!active) return;
        setLoadFailed(true);
        toast(err instanceof Error ? err.message : 'Failed to load companies', 'destructive');
      }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, filter, sortField, order, page, toast]);

  function sort(field: SortField, direction: typeof order) {
    setSortField(field);
    setOrder(direction);
    setPage(1);
  }

  async function toggleFlag(company: CompanyListItem, flag: Flag) {
    const next = !company[flag];
    try {
      await companiesApi.update(company.id, { [flag]: next });
      setCompanies(items => items.map(c => c.id === company.id ? { ...c, [flag]: next } : c));
      toast(`${company.name} updated`, 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Failed to update company', 'destructive'); }
  }

  function edit(company: CompanyListItem) {
    setName(company.name);
    setWebsite(company.website || '');
    setEditing(company);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !name.trim() || saving) return;
    setSaving(true);
    const url = website.trim();
    try {
      const updated = await companiesApi.update(editing.id, {
        name: name.trim(),
        website: url && !/^https?:\/\//.test(url) ? 'https://' + url : url || undefined,
      });
      setCompanies(items => items.map(c => c.id === editing.id ? { ...c, ...updated } : c));
      setEditing(null);
      toast('Company saved', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Failed to save company', 'destructive'); }
    finally { setSaving(false); }
  }

  async function remove(company: CompanyListItem) {
    if (!await requestConfirmation({ title: `Delete ${company.name}?`, description: 'This will also delete all applications for this company.' })) return;
    try {
      await companiesApi.delete(company.id);
      setCompanies(items => items.filter(c => c.id !== company.id));
      setTotal(n => Math.max(0, n - 1));
      const pages = Math.max(1, Math.ceil((total - 1) / limit));
      setTotalPages(pages);
      if (page > pages) setPage(pages);
      toast('Company deleted', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Failed to delete company', 'destructive'); }
  }

  return (
    <div className="space-y-5">
      {confirmationDialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Companies" />
        <Button asChild className="min-h-10"><Link to="/companies/new">Add Company</Link></Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input type="search" aria-label="Search companies" placeholder="Search company name..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <Select aria-label="Filter companies" value={filter} onChange={e => { setFilter(e.target.value as Filter); setPage(1); }}>
          <option value="">All Companies</option><option value="star">⭐ Favorites</option><option value="revisit">🔖 Revisit</option>
        </Select>
      </div>
      {loading ? <div role="status" aria-label="Loading companies"><Skeleton className="h-40" /></div> : loadFailed ? (
        <EmptyState title="Could not load companies" />
      ) : companies.length === 0 ? (
        <EmptyState title={search || filter ? 'No matching companies' : 'No companies yet'}>
          <Button asChild variant="link" className="min-h-10"><Link to="/companies/new">Add a company</Link></Button>
        </EmptyState>
      ) : (
        <>
          <Select aria-label="Sort companies" className="lg:hidden" value={`${sortField}-${order}`} onChange={e => {
            const [field, direction] = e.target.value.split('-') as [SortField, typeof order];
            sort(field, direction);
          }}>
            <option value="name-asc">Name A-Z</option><option value="name-desc">Name Z-A</option>
            <option value="applicationCount-desc">Most Apps</option><option value="applicationCount-asc">Fewest Apps</option>
            <option value="star-desc">Starred First</option><option value="revisit-desc">Revisit First</option>
          </Select>
          <CompanyResults companies={companies} sortField={sortField} order={order}
            onSort={field => sort(field, field === sortField ? (order === 'asc' ? 'desc' : 'asc') : (field === 'name' ? 'asc' : 'desc'))}
            onFlag={toggleFlag} onEdit={edit} onDelete={remove} />
        </>
      )}
      {totalPages > 1 && <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Showing {(page - 1) * limit + 1} – {Math.min(page * limit, total)} of {total} companies</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="min-h-10" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm">Page {page} of {totalPages}</span>
          <Button variant="outline" className="min-h-10" disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>}
      <Dialog open={!!editing} onOpenChange={open => { if (!open && !saving) setEditing(null); }}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle className="mb-4 text-xl font-semibold">Edit Company</DialogTitle>
          <form onSubmit={save} className="space-y-4">
            <div><Label htmlFor="company-edit-name">Name</Label><Input id="company-edit-name" required value={name} onChange={e => setName(e.target.value)} /></div>
            <div><Label htmlFor="company-edit-url">Website (optional)</Label><Input id="company-edit-url" value={website} onChange={e => setWebsite(e.target.value)} placeholder="www.example.com" /></div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="min-h-10" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={saving || !name.trim()} className="min-h-10">Save Changes</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
