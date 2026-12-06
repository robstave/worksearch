import type { WorkLocationType } from '@/api';

// Compact work location badges
export const WORK_LOCATIONS = {
  REMOTE: { letter: 'R', color: 'bg-info text-info-foreground', label: 'Remote' },
  ONSITE: { letter: 'O', color: 'bg-warning text-warning-foreground', label: 'On-site' },
  HYBRID: { letter: 'H', color: 'bg-secondary text-secondary-foreground', label: 'Hybrid' },
  CONTRACT: { letter: 'C', color: 'bg-success text-success-foreground', label: 'Contract' },
} as const satisfies Record<WorkLocationType, { letter: string; color: string; label: string }>;
