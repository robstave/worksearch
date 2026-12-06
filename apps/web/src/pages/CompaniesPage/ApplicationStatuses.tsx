import type { CompanyApplicationStatus } from '@/api';
import { Badge } from '@/components/ui/badge';
import { BadgeTooltip } from '@/components/ui/tooltip';
import { APPLICATION_STATES, STATE_CLASSES } from '@/lib/stateColors';
import { formatApplicationDate } from '@/lib/applicationDate';

export function ApplicationStatuses({ applications }: { applications: CompanyApplicationStatus[] }) {
  if (!applications.length) return <span aria-label="No applications">—</span>;
  return (
    <div className="flex flex-wrap gap-1" aria-label="Application statuses">
      {applications.map(app => {
        const state = APPLICATION_STATES[app.currentState];
        const text = [
          app.jobTitle, state.label,
          app.appliedAt && `Applied: ${formatApplicationDate(app.appliedAt)}`,
          app.lastTransitionAt && `Status updated: ${new Date(app.lastTransitionAt).toLocaleDateString()}`,
        ].filter(Boolean).join('\n');
        return (
          <BadgeTooltip key={app.id} text={text}>
            <Badge tabIndex={0} aria-label={text} className={`size-6 cursor-help items-center justify-center p-0 focus-visible:outline-ring ${STATE_CLASSES[app.currentState]}`}>
              {state.letter}
            </Badge>
          </BadgeTooltip>
        );
      })}
    </div>
  );
}
