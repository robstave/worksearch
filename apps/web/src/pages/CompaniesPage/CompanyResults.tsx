import { Link } from 'react-router-dom';
import type { Company } from '@/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DocumentPlusIcon, FlagIcon, PencilIcon, StarIcon, TrashIcon } from './icons';

export type SortField = 'name' | 'applicationCount' | 'createdAt' | 'star' | 'revisit';
export type Flag = 'star' | 'revisit';

interface Actions {
  onFlag: (company: Company, flag: Flag) => void;
  onEdit: (company: Company) => void;
  onDelete: (company: Company) => void;
}
interface Props extends Actions {
  companies: Company[];
  sortField: SortField;
  order: 'asc' | 'desc';
  onSort: (field: SortField) => void;
}

const iconButton = 'size-10 shrink-0';
const linkStyle = 'inline-flex min-h-10 max-w-full items-center break-all rounded text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring';

function FlagButton({ company, flag, onFlag }: Pick<Actions, 'onFlag'> & { company: Company; flag: Flag }) {
  const star = flag === 'star';
  const Icon = star ? StarIcon : FlagIcon;
  const label = star ? 'Star company' : 'Flag for revisit';
  return (
    <Button variant="ghost" size="icon" className={iconButton} aria-label={label} title={label}
      aria-pressed={company[flag]} onClick={() => onFlag(company, flag)}>
      <span className={company[flag] ? 'text-warning' : 'text-muted-foreground'}><Icon filled={company[flag]} /></span>
    </Button>
  );
}

function EditActions({ company, onEdit, onDelete }: Pick<Actions, 'onEdit' | 'onDelete'> & { company: Company }) {
  return (
    <>
      <Button variant="ghost" size="icon" className={iconButton} title="Edit company" aria-label="Edit company" onClick={() => onEdit(company)}><PencilIcon /></Button>
      <Button asChild variant="ghost" size="icon" className={iconButton}>
        <Link to="/applications/new" state={{ companyId: company.id, companyName: company.name }} aria-label="New application" title="New application"><DocumentPlusIcon /></Link>
      </Button>
      <Button variant="ghost" size="icon" className={iconButton} title="Delete company" aria-label="Delete company" onClick={() => onDelete(company)}><TrashIcon /></Button>
    </>
  );
}

function Website({ company }: { company: Company }) {
  return company.website && <a href={company.website} target="_blank" rel="noopener noreferrer" className={linkStyle}>{company.website.replace(/^https?:\/\//, '')}</a>;
}

export function CompanyResults({ companies, sortField, order, onSort, onFlag, onEdit, onDelete }: Props) {
  const fields = [
    ['name', 'Name'], [null, 'Website'], ['star', 'Starred'], ['revisit', 'Revisit'], ['applicationCount', 'Apps'], [null, 'Actions'],
  ] as const;

  return (
    <>
      <div className="space-y-3 lg:hidden">
        {companies.map(company => (
          <Card key={company.id} className="space-y-1 p-4">
            <Link className={linkStyle + ' font-semibold'} to={`/companies/${company.id}`}>{company.name}</Link>
            {company.website && <div><Website company={company} /></div>}
            <Link className={linkStyle} to={`/applications/list?search=${encodeURIComponent(company.name)}`}>
              {company.applicationCount} application{company.applicationCount !== 1 ? 's' : ''}
            </Link>
            <div className="flex flex-wrap gap-1 border-t pt-2">
              <FlagButton company={company} flag="star" onFlag={onFlag} />
              <FlagButton company={company} flag="revisit" onFlag={onFlag} />
              <EditActions company={company} onEdit={onEdit} onDelete={onDelete} />
            </div>
          </Card>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-lg border bg-card text-card-foreground lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>{fields.map(([field, label]) => (
              <th key={label} scope="col" className="px-3 py-2" aria-sort={field && sortField === field ? (order === 'asc' ? 'ascending' : 'descending') : undefined}>
                {field ? <Button variant="ghost" className="min-h-10 px-1" onClick={() => onSort(field)}>{label}{sortField === field && (order === 'asc' ? ' ↑' : ' ↓')}</Button> : label}
              </th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {companies.map(company => (
              <tr key={company.id}>
                <td className="max-w-64 px-3 py-2"><Link className={linkStyle} to={`/companies/${company.id}`}>{company.name}</Link></td>
                <td className="max-w-56 px-3 py-2">{company.website ? <Website company={company} /> : '—'}</td>
                <td className="px-3 py-2"><FlagButton company={company} flag="star" onFlag={onFlag} /></td>
                <td className="px-3 py-2"><FlagButton company={company} flag="revisit" onFlag={onFlag} /></td>
                <td className="px-3 py-2"><Link className={linkStyle + ' min-w-10 justify-center'} to={`/applications/list?search=${encodeURIComponent(company.name)}`}>{company.applicationCount}</Link></td>
                <td className="px-3 py-2"><div className="flex gap-1"><EditActions company={company} onEdit={onEdit} onDelete={onDelete} /></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
