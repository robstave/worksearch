import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Application } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { formatApplicationDate } from '@/lib/applicationDate';
import { STATE_CLASSES } from '@/lib/stateColors';

export type SortField = 'updatedAt' | 'company' | 'appliedAt' | 'jobTitle' | 'state' | 'workLocation' | 'hot';
type SortOrder = 'asc' | 'desc';
interface SortProps {
  sortField: SortField;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
}

function SortHeader({ field, children, className, sortField, sortOrder, onSort }: SortProps & {
  field: SortField; children: ReactNode; className?: string;
}) {
  const selected = sortField === field;
  return <th scope="col" className={className} aria-sort={selected ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <Button variant="ghost" className="h-10 w-full justify-start px-2" onClick={() => onSort(field)}>
      {children}{selected && <span aria-hidden="true">{sortOrder === 'asc' ? '↑' : '↓'}</span>}
    </Button>
  </th>;
}

// Compact work location badges
const WORK_LOCATION_BADGES: Record<string, { letter: string; color: string; label: string }> = {
  REMOTE: { letter: 'R', color: 'bg-info text-info-foreground', label: 'Remote' },
  ONSITE: { letter: 'O', color: 'bg-warning text-warning-foreground', label: 'On-site' },
  HYBRID: { letter: 'H', color: 'bg-secondary text-secondary-foreground', label: 'Hybrid' },
  CONTRACT: { letter: 'C', color: 'bg-success text-success-foreground', label: 'Contract' },
};

const WorkLocationBadge = ({ location }: { location: string | null | undefined }) => {
  if (!location) return <span className="text-muted-foreground text-sm">—</span>;
  const badge = WORK_LOCATION_BADGES[location];
  if (!badge) return <span className="text-muted-foreground text-sm">—</span>;
  return (
    <span
      className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold ${badge.color} cursor-help`}
      title={badge.label} aria-label={badge.label}
    >
      {badge.letter}
    </span>
  );
};

const FireIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 20 20"
    fill="currentColor"
    className="w-5 h-5 text-warning"
  >
    <path
      fillRule="evenodd"
      d="M13.5 4.938a7 7 0 11-9.006 1.737c.202-.257.59-.218.793.039.278.352.594.672.943.954.332.269.786-.049.786-.49V6.5a.75.75 0 011.5 0v.667c0 .441.454.759.786.49.349-.282.665-.602.943-.954.203-.257.59-.296.793-.039A7.001 7.001 0 0113.5 4.938zM10 15a3 3 0 100-6 3 3 0 000 6z"
      clipRule="evenodd"
    />
  </svg>
);

function PriorityButton({ app, onToggleHot }: {
  app: Application;
  onToggleHot: (event: React.MouseEvent, app: Application) => void;
}) {
  const flag = app.shady ? 'Shady' : app.longShot ? 'Long Shot' : '';
  const title = app.hot
    ? `Hot since ${app.hotDate ? new Date(app.hotDate).toLocaleDateString() : 'unknown'} · Unmark as hot`
    : flag ? `${flag} · Mark as hot` : 'Mark as hot';

  return (
    <Button variant="ghost" size="icon"
      type="button"
      onClick={(event) => onToggleHot(event, app)}
      aria-label={title}
      aria-pressed={app.hot}
      title={title}
      className="group size-10 shrink-0"
    >
      {app.hot ? <FireIcon /> : app.shady ? '⚠️' : app.longShot ? '🎯' : (
        <span aria-hidden="true" className="text-muted-foreground">+</span>
      )}
    </Button>
  );
}

interface Props extends SortProps {
  applications: Application[];
  onSortChange: (field: SortField, order: SortOrder) => void;
  onToggleHot: (event: React.MouseEvent, app: Application) => void;
}

export function ApplicationResults({ applications, sortField, sortOrder, onSort, onSortChange, onToggleHot }: Props) {
  const navigate = useNavigate();
  return (
    <>
        {/* Mobile/Tablet Card Layout */}
        <div className="lg:hidden space-y-3">
          {/* Sort selector for mobile */}
          <div className="flex flex-wrap gap-2 mb-4">
            <Select aria-label="Sort applications"
              value={`${sortField}-${sortOrder}`}
              onChange={(e) => {
                const [field, order] = e.target.value.split('-') as [typeof sortField, 'asc' | 'desc'];
                onSortChange(field, order);
              }}
              className="min-h-10"
            >
              <option value="updatedAt-desc">Recently Updated</option>
              <option value="updatedAt-asc">Oldest Updated</option>
              <option value="appliedAt-desc">Recently Applied</option>
              <option value="appliedAt-asc">Oldest Applied</option>
              <option value="company-asc">Company A-Z</option>
              <option value="company-desc">Company Z-A</option>
              <option value="jobTitle-asc">Title A-Z</option>
              <option value="state-asc">State</option>
              <option value="hot-desc">Hot 🔥</option>
              <option value="hot-asc">Not Hot First</option>
            </Select>
          </div>
          
          {applications.map((app) => (
            <Card
              key={app.id}
              onClick={() => navigate(`/applications/${app.id}`)}
              className="cursor-pointer p-4 transition-colors hover:border-ring sm:p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <PriorityButton app={app} onToggleHot={onToggleHot} />
                    <Link
                      to={`/companies/${app.company.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex min-h-10 max-w-full items-center break-all font-medium text-foreground hover:text-primary focus-visible:outline-ring"
                    >
                      {app.company.name}
                    </Link>
                    <WorkLocationBadge location={app.workLocation} />
                  </div>
                  <Link to={`/applications/${app.id}`} onClick={e => e.stopPropagation()} className="inline-flex min-h-10 items-center break-words text-sm text-foreground hover:underline">{app.jobTitle}</Link>
                </div>
                <Badge
                  className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium shrink-0 ${STATE_CLASSES[app.currentState]}`}
                >
                  {app.currentState}
                </Badge>
              </div>
              {app.salaryRange && (
                <p className="mt-2 wrap-anywhere text-sm text-foreground">Salary Range: {app.salaryRange}</p>
              )}
              <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
                <span>Applied: {app.appliedAt ? formatApplicationDate(app.appliedAt) : '—'}</span>
                <span>Updated: {new Date(app.updatedAt).toLocaleDateString()}</span>
              </div>
            </Card>
          ))}
        </div>

        {/* Desktop Table Layout */}
        <div className="hidden overflow-x-auto rounded-lg border bg-surface-raised lg:block">
          <table className="w-full min-w-[64rem] table-fixed">
            <thead className="bg-muted">
              <tr>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="hot" className="w-14 text-center">🔥</SortHeader>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="company" className="w-[16%]">Company</SortHeader>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="jobTitle" className="w-[22%]">Job Title</SortHeader>
                <th scope="col" className="w-[15%] px-4 py-3 text-left text-sm font-medium text-foreground">Salary Range</th>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="workLocation" className="w-16">Loc</SortHeader>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="state" className="w-[14%]">State</SortHeader>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="appliedAt">Applied</SortHeader>
                <SortHeader sortField={sortField} sortOrder={sortOrder} onSort={onSort} field="updatedAt">Updated</SortHeader>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {applications.map((app) => (
                <tr
                  key={app.id}
                  onClick={() => navigate(`/applications/${app.id}`)}
                  className="hover:bg-muted cursor-pointer"
                >
                  <td className="px-2 py-3 text-center">
                    <PriorityButton app={app} onToggleHot={onToggleHot} />
                  </td>
                  <td className="px-4 py-3 text-left text-foreground font-medium truncate">
                    <Link
                      to={`/companies/${app.company.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex min-h-10 max-w-full items-center hover:text-primary transition-colors"
                    >
                      {app.company.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-left text-foreground truncate"><Link to={`/applications/${app.id}`} onClick={e => e.stopPropagation()} className="inline-flex min-h-10 items-center hover:underline">{app.jobTitle}</Link></td>
                  <td className="px-4 py-3 text-left text-sm text-foreground wrap-anywhere">{app.salaryRange || '—'}</td>
                  <td className="px-4 py-3 text-left">
                    <WorkLocationBadge location={app.workLocation} />
                  </td>
                  <td className="px-4 py-3 text-left">
                    <Badge
                      className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${STATE_CLASSES[app.currentState]}`}
                    >
                      {app.currentState}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-left text-muted-foreground text-sm">
                    {app.appliedAt ? formatApplicationDate(app.appliedAt) : '—'}
                  </td>
                  <td className="px-4 py-3 text-left text-muted-foreground text-sm">
                    {new Date(app.updatedAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
    </>
  );
}
