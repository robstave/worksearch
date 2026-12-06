import type { AppState } from '../api';

export const APPLICATION_STATES = {
  INTERESTED: { label: 'Interested', letter: 'I', token: 'info' },
  APPLIED: { label: 'Applied', letter: 'P', token: 'warning' },
  SCREENING: { label: 'Screening', letter: 'S', token: 'primary' },
  INTERVIEW: { label: 'Interview', letter: 'A', token: 'info' },
  INTERVIEW_2: { label: 'Interview 2', letter: 'B', token: 'info' },
  INTERVIEW_3: { label: 'Interview 3', letter: 'C', token: 'info' },
  OFFER: { label: 'Offer', letter: 'O', token: 'success' },
  ACCEPTED: { label: 'Accepted', letter: 'Y', token: 'success' },
  DECLINED: { label: 'Declined', letter: 'D', token: 'warning' },
  REJECTED: { label: 'Rejected', letter: 'R', token: 'destructive' },
  GHOSTED: { label: 'Ghosted', letter: 'G', token: 'secondary' },
  TRASH: { label: 'Trash', letter: 'T', token: 'muted' },
} as const satisfies Record<AppState, { label: string; letter: string; token: string }>;

const toneClasses = {
  info: 'bg-info text-info-foreground',
  warning: 'bg-warning text-warning-foreground',
  primary: 'bg-primary text-primary-foreground',
  success: 'bg-success text-success-foreground',
  destructive: 'bg-destructive text-destructive-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  muted: 'bg-muted text-muted-foreground',
};

export const stateEntries = Object.entries(APPLICATION_STATES);
export const STATE_CLASSES = Object.fromEntries(stateEntries.map(([id, state]) => [id, toneClasses[state.token]]));
export const STATE_LABELS = Object.fromEntries(stateEntries.map(([id, state]) => [id, state.label]));
export const STATE_COLORS = Object.fromEntries(stateEntries.map(([id, state]) => [id, `hsl(var(--${state.token}))`]));

export const TERMINAL_STATES = [
  'ACCEPTED',
  'DECLINED',
  'REJECTED',
  'GHOSTED',
  'TRASH',
] as const;

export function isTerminalState(state: string): boolean {
  return (TERMINAL_STATES as readonly string[]).includes(state);
}

/** Marker info for terminal states on the swimlane timeline */
export const TERMINAL_MARKERS: Record<
  string,
  { symbol: string; label: string }
> = {
  REJECTED: { symbol: '✗', label: APPLICATION_STATES.REJECTED.label },
  GHOSTED: { symbol: '👻', label: APPLICATION_STATES.GHOSTED.label },
  DECLINED: { symbol: '✗', label: APPLICATION_STATES.DECLINED.label },
  ACCEPTED: { symbol: '✓', label: APPLICATION_STATES.ACCEPTED.label },
};
