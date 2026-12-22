import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';

type Sort = 'name' | 'updatedAt';
type Order = 'asc' | 'desc';
type Resource = { id: string; name: string; updatedAt: string };
type Column<T, ExtraSort> = {
  title: string;
  render: (item: T, onSaved: (updated: T) => void) => ReactNode;
  width: string;
  sort?: ExtraSort;
};

type Props<T extends Resource, ExtraSort extends string> = {
  title: string;
  singular: string;
  nameLabel?: string;
  basePath: string;
  list: (params: { search?: string; sort: Sort | ExtraSort; order: Order }) => Promise<{ items: T[] }>;
  columns: Column<T, ExtraSort>[];
};

export function ResourceList<T extends Resource, ExtraSort extends string = never>({ title, singular, nameLabel = 'Name', basePath, list, columns }: Props<T, ExtraSort>) {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort | ExtraSort>('name');
  const [order, setOrder] = useState<Order>('asc');

  const [revision, setRevision] = useState(0);

  function onSaved(updated: T) {
    setItems(previous => previous.map(item => item.id === updated.id ? updated : item));
    setRevision(value => value + 1);
  }

  useEffect(() => {
    let current = true;
    list({ search: search || undefined, sort, order })
      .then(result => { if (current) setItems(result.items); })
      .catch(error => { if (current) toast(error instanceof Error ? error.message : `Failed to load ${title.toLowerCase()}`, 'destructive'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [list, search, sort, order, toast, title, revision]);

  function sortHeading(field: Sort | ExtraSort, label: string, width: string) {
    return (
      <th key={field} className={width} aria-sort={sort === field ? (order === 'asc' ? 'ascending' : 'descending') : undefined}>
        <Button variant="ghost" className="min-h-10 justify-start px-3" onClick={() => {
          setSort(field);
          setOrder(sort === field ? (order === 'asc' ? 'desc' : 'asc') : (field === 'name' ? 'asc' : 'desc'));
        }}>
          {label} {sort === field && (order === 'asc' ? '↑' : '↓')}
        </Button>
      </th>
    );
  }

  function openRow(event: React.MouseEvent, item: T) {
    if (event.target instanceof Element && !event.target.closest('a, button, [role="dialog"]')) {
      navigate(`${basePath}/${item.id}`);
    }
  }

  function itemLink(item: T) {
    return <Link className="inline-flex min-h-10 items-center break-all font-medium hover:underline focus-visible:outline-ring"
      to={`${basePath}/${item.id}`}>{item.name}</Link>;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={title} />
        <Button asChild className="min-h-10"><Link to={`${basePath}/new`}>+ Add {singular}</Link></Button>
      </div>
      <Input type="search" aria-label={`Search ${title.toLowerCase()}`} placeholder={`Search ${title.toLowerCase()}...`}
        value={search} onChange={event => setSearch(event.target.value)} />
      {loading ? (
        <div role="status" aria-label={`Loading ${title.toLowerCase()}`} className="space-y-3">
          <Skeleton className="h-14" /><Skeleton className="h-14" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={search ? 'No matching results' : `No ${title.toLowerCase()} saved yet.`}>
          <Button asChild variant="link" className="min-h-10">
            <Link to={`${basePath}/new`}>Add {search ? 'a' : 'your first'} {singular.toLowerCase()}</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            <Select aria-label={`Sort ${title.toLowerCase()}`} value={`${sort}-${order}`} onChange={event => {
              const [field, direction] = event.target.value.split('-') as [Sort | ExtraSort, Order];
              setSort(field);
              setOrder(direction);
            }}>
              <option value="name-asc">{nameLabel} A-Z</option><option value="name-desc">{nameLabel} Z-A</option>
              {columns.filter(column => column.sort).flatMap(column => [
                <option key={column.sort + '-desc'} value={column.sort + '-desc'}>{column.title} first</option>,
                <option key={column.sort + '-asc'} value={column.sort + '-asc'}>{column.title} last</option>,
              ])}
              <option value="updatedAt-desc">Recently Updated</option><option value="updatedAt-asc">Oldest Updated</option>
            </Select>
            {items.map(item => (
              <Card key={item.id} onClick={event => openRow(event, item)} className="cursor-pointer space-y-2">
                {itemLink(item)}
                {columns.map(column => <div className="min-w-0 break-words" key={column.title}>{column.render(item, onSaved)}</div>)}
                <p className="border-t pt-2 text-xs text-muted-foreground">Updated: {new Date(item.updatedAt).toLocaleDateString()}</p>
              </Card>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-lg border bg-surface-raised lg:block">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  {sortHeading('name', nameLabel, 'w-1/4')}
                  {columns.map(column => column.sort ? sortHeading(column.sort, column.title, column.width) : <th key={column.title} className={`px-3 py-2 ${column.width}`}>{column.title}</th>)}
                  {sortHeading('updatedAt', 'Updated', 'w-[16%]')}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map(item => <tr key={item.id} onClick={event => openRow(event, item)} className="cursor-pointer hover:bg-muted">
                  <td className="px-3 py-2">{itemLink(item)}</td>
                  {columns.map(column => <td className="min-w-0 break-words px-3 py-2" key={column.title}>{column.render(item, onSaved)}</td>)}
                  <td className="px-3 py-2 text-muted-foreground">{new Date(item.updatedAt).toLocaleDateString()}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
