import type { CalendarEventType } from '@/api';

export const EVENT_TYPE_OPTIONS: { value: CalendarEventType; label: string; icon: string }[] = [
  { value: 'SCREENING', label: 'Screening', icon: '📋' },
  { value: 'INTERVIEW', label: 'Interview', icon: '🎤' },
  { value: 'TECH_SCREENING', label: 'Tech Screening', icon: '💻' },
  { value: 'TODO', label: 'Todo', icon: '✅' },
  { value: 'MEETUP', label: 'Meetup', icon: '👥' },
  { value: 'FOLLOWUP', label: 'Follow-up', icon: '📞' },
  { value: 'CALL', label: 'Call', icon: '📱' },
  { value: 'DEADLINE', label: 'Deadline', icon: '⏰' },
  { value: 'NONE', label: 'None', icon: '📅' },
  { value: 'OTHER', label: 'Other', icon: '📌' },
];

// Event types that support Confirmed + Follow-up checkboxes
export const REPLY_EVENT_TYPES: CalendarEventType[] = ['SCREENING', 'INTERVIEW', 'TECH_SCREENING', 'CALL'];
