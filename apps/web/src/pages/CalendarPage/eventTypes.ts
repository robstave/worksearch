import type { ComponentProps } from 'react';
import type { CalendarEventType } from '@/api';
import type { Badge } from '@/components/ui/badge';

export const eventTypes: Record<CalendarEventType, { label: string; variant: NonNullable<ComponentProps<typeof Badge>['variant']>; icon: string }> = {
  SCREENING: { label: 'Screening', variant: 'info', icon: '📋' },
  INTERVIEW: { label: 'Interview', variant: 'success', icon: '🎤' },
  TECH_SCREENING: { label: 'Tech Screen', variant: 'info', icon: '💻' },
  TODO: { label: 'Todo', variant: 'warning', icon: '✅' },
  MEETUP: { label: 'Meetup', variant: 'secondary', icon: '👥' },
  FOLLOWUP: { label: 'Follow-up', variant: 'info', icon: '📞' },
  CALL: { label: 'Call', variant: 'secondary', icon: '📱' },
  DEADLINE: { label: 'Deadline', variant: 'destructive', icon: '⏰' },
  NONE: { label: 'Event', variant: 'secondary', icon: '📅' },
  OTHER: { label: 'Other', variant: 'secondary', icon: '📌' },
};
