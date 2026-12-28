import { Link } from 'react-router-dom';
import type { CompanyDetail } from '@/api';
import { MatchScore } from '@/components/MatchScore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { formatApplicationDate } from '@/lib/applicationDate';
import { STATE_CLASSES, STATE_LABELS } from '@/lib/stateColors';

export function Applications({ company, toggleHot }: { company: CompanyDetail; toggleHot: (app: CompanyDetail['applications'][number]) => void }) {
  const state = { companyId: company.id, companyName: company.name };
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Applications ({company.applications.length})</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild className="min-h-10"><Link to="/events/new" state={state}>Add Event</Link></Button>
          <Button asChild className="min-h-10"><Link to="/applications/new" state={state}>New Application</Link></Button>
        </div>
      </div>
      {company.applications.length === 0 ? <EmptyState title="No applications yet" /> : (
        <ul className="space-y-2">{company.applications.map(app => (
          <li key={app.id} className="flex items-center gap-2 rounded-md bg-surface p-2">
            <Button variant="ghost" size="icon" className="size-10 shrink-0" onClick={() => toggleHot(app)}
              aria-label="Mark as hot" aria-pressed={app.hot} title={app.hot ? `Hot since ${app.hotDate ? new Date(app.hotDate).toLocaleDateString() : 'unknown'}` : 'Mark as hot'}>
              <svg viewBox="0 0 20 20" fill="currentColor" className={app.hot ? 'text-warning' : 'text-muted-foreground'} aria-hidden="true">
                <path fillRule="evenodd" d="M13.5 4.938a7 7 0 11-9.006 1.737c.202-.257.59-.218.793.039.278.352.594.672.943.954.332.269.786-.049.786-.49V6.5a.75.75 0 011.5 0v.667c0 .441.454.759.786.49.349-.282.665-.602.943-.954.203-.257.59-.296.793-.039A7.001 7.001 0 0113.5 4.938zM10 15a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
              </svg>
            </Button>
            <Link to={`/applications/${app.id}`} className="flex min-h-10 min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded focus-visible:outline-2 focus-visible:outline-ring">
              <span className="min-w-0 break-words font-medium">
                {app.jobTitle}
                {(app.appliedAt || app.matchScore != null) && (
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    {app.appliedAt && <span>Applied: {formatApplicationDate(app.appliedAt)}</span>}
                    {app.matchScore != null && <MatchScore score={app.matchScore} compact />}
                  </span>
                )}
              </span>
              <Badge className={STATE_CLASSES[app.currentState]}>{STATE_LABELS[app.currentState]}</Badge>
            </Link>
          </li>
        ))}</ul>
      )}
    </Card>
  );
}
