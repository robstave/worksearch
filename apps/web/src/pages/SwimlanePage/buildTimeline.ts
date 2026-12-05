import type { SwimlaneApp, AppState } from '@/api';
import { STATE_COLORS, isTerminalState } from '@/lib/stateColors';

interface Segment {
  state: string;
  startDate: Date;
  endDate: Date;
  color: string;
}

interface TerminalInfo {
  state: string;
  date: Date;
  color: string;
}

export interface AppRow {
  id: string;
  label: string;
  company: string;
  currentState: AppState;
  segments: Segment[];
  terminal: TerminalInfo | null;
}

function buildRow(app: SwimlaneApp): { segments: Segment[]; terminal: TerminalInfo | null } {
  const segments: Segment[] = [];
  let terminal: TerminalInfo | null = null;
  const transitions = app.transitions.filter(
    (t) => t.toState !== 'INTERESTED' && t.toState !== 'TRASH',
  );

  if (transitions.length === 0) return { segments, terminal };

  // Check if the last transition is a terminal state
  const lastT = transitions[transitions.length - 1];
  if (isTerminalState(lastT.toState)) {
    terminal = {
      state: lastT.toState,
      date: new Date(lastT.date),
      color: STATE_COLORS[lastT.toState] || STATE_COLORS.START,
    };
  }

  // Build segments for non-terminal states only
  // Terminal states contribute their date as the end boundary of the previous segment
  for (let i = 0; i < transitions.length; i++) {
    const t = transitions[i];
    if (isTerminalState(t.toState)) continue;

    const startDate = new Date(t.date);
    let endDate: Date;

    if (i + 1 < transitions.length) {
      endDate = new Date(transitions[i + 1].date);
    } else {
      endDate = new Date(); // ongoing — no terminal state yet
    }

    segments.push({
      state: t.toState,
      startDate,
      endDate,
      color: STATE_COLORS[t.toState] || STATE_COLORS.START,
    });
  }

  return { segments, terminal };
}

export function buildTimeline(data: SwimlaneApp[], daysFilter: number | null) {
  if (data.length === 0)
    return { rows: [], minDate: new Date(), maxDate: new Date(), ticks: [] };

  // Filter by date range if specified
  let filteredData = data;
  if (daysFilter) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysFilter);
    filteredData = data.filter((app) => {
      const appDate = new Date(app.appliedAt);
      return appDate >= cutoffDate;
    });
  }

  const rows: AppRow[] = filteredData
    .map((app) => {
      const { segments, terminal } = buildRow(app);
      return {
        id: app.id,
        label: `${app.company} — ${app.jobTitle}`,
        company: app.company,
        currentState: app.currentState,
        segments,
        terminal,
      };
    })
    .filter((r) => r.segments.length > 0);

  // Find date range across all segments and terminal markers
  let min = Infinity;
  let max = -Infinity;
  for (const row of rows) {
    for (const seg of row.segments) {
      const s = seg.startDate.getTime();
      const e = seg.endDate.getTime();
      if (s < min) min = s;
      if (e > max) max = e;
    }
    if (row.terminal) {
      const t = row.terminal.date.getTime();
      if (t < min) min = t;
      if (t > max) max = t;
    }
  }

  // Add a small padding to the range
  const rangePad = (max - min) * 0.02 || 86400000;
  const minDate = new Date(min - rangePad);
  const maxDate = new Date(max + rangePad);

  // Generate tick marks (roughly monthly or weekly depending on range)
  const rangeMs = maxDate.getTime() - minDate.getTime();
  const rangeDays = rangeMs / 86400000;
  const ticks: { date: Date; label: string }[] = [];

  if (rangeDays > 120) {
    // Monthly ticks
    const cursor = new Date(minDate);
    cursor.setDate(1);
    cursor.setMonth(cursor.getMonth() + 1);
    while (cursor <= maxDate) {
      ticks.push({
        date: new Date(cursor),
        label: cursor.toLocaleDateString('en-US', {
          month: 'short',
          year:
            cursor.getMonth() === 0
              ? 'numeric'
              : undefined,
        }),
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else if (rangeDays > 30) {
    // Bi-weekly
    const cursor = new Date(minDate);
    cursor.setDate(cursor.getDate() + (7 - cursor.getDay())); // next Sunday
    while (cursor <= maxDate) {
      ticks.push({
        date: new Date(cursor),
        label: cursor.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
      });
      cursor.setDate(cursor.getDate() + 14);
    }
  } else {
    // Weekly
    const cursor = new Date(minDate);
    cursor.setDate(cursor.getDate() + (7 - cursor.getDay()));
    while (cursor <= maxDate) {
      ticks.push({
        date: new Date(cursor),
        label: cursor.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
      });
      cursor.setDate(cursor.getDate() + 7);
    }
  }

  return { rows, minDate, maxDate, ticks };
}
