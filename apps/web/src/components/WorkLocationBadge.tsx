import type { WorkLocationType } from '@/api';
import { BadgeTooltip } from './ui/tooltip';
import { WORK_LOCATIONS } from '@/lib/workLocation';

export function WorkLocationBadge({ location }: { location: WorkLocationType | null }) {
  const badge = location && WORK_LOCATIONS[location];
  if (!badge) return <span className="text-muted-foreground text-sm">—</span>;
  return (
    <BadgeTooltip text={badge.label} disableHoverableContent>
      <span tabIndex={0} aria-label={badge.label}
        className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold ${badge.color} cursor-help focus-visible:outline-ring`}>
        {badge.letter}
      </span>
    </BadgeTooltip>
  );
}
