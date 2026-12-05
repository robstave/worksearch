import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventsApi } from '../api';
import type { CalendarEvent } from '../api';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { EventBadge, EventList } from './CalendarPage/EventList';
import { eventTypes } from './CalendarPage/eventTypes';
import { Button } from '@/components/ui/button';

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

function isSameDay(d1: Date, d2: Date) {
  return d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();
}

function isToday(date: Date) {
  return isSameDay(date, new Date());
}

function isPast(date: Date) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return date < now;
}

export function CalendarPage() {
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const navigate = useNavigate();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  // Calendar navigation state
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const res = await eventsApi.list();
        setEvents(res.items);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to load events', 'destructive');
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, [toast]);

  // Upcoming events (today and future, limited to 10)
  const upcomingEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return events
      .filter((e) => new Date(e.scheduledAt) >= today)
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
      .slice(0, 10);
  }, [events]);

  // Past events (before today, most recent first)
  const pastEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return events
      .filter((e) => new Date(e.scheduledAt) < today)
      .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
      .slice(0, 5);
  }, [events]);

  // Events grouped by date for the calendar
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const d = new Date(event.scheduledAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(event);
    }
    return map;
  }, [events]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleToday = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!await requestConfirmation({
      title: 'Delete this event?',
      description: 'This action cannot be undone.',
    })) return;
    try {
      await eventsApi.delete(eventId);
      toast('Event deleted', 'success');
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete event', 'destructive');
    }
  };

  if (loading) {
    return <div role="status" aria-label="Loading calendar" className="space-y-4"><Skeleton className="h-10 w-40" /><Skeleton className="h-40" /><Skeleton className="h-80" /></div>;
  }

  // Calendar grid data
  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth);
  const monthName = new Date(viewYear, viewMonth).toLocaleString('default', { month: 'long' });
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Build calendar cells
  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d);
  // Pad to complete the last row
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {confirmationDialog}
      <PageHeader title="Calendar" className="flex flex-wrap items-center justify-between gap-3">
        <Button onClick={() => navigate('/events/new')} className="min-h-10">+ New Event</Button>
      </PageHeader>
      <EventList events={upcomingEvents} onDelete={handleDeleteEvent} />
      {pastEvents.length > 0 && <EventList events={pastEvents} />}
      <Card className="px-2 sm:px-6">
        {/* Month Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-foreground">
              {monthName} {viewYear}
            </h2>
            <Button
              onClick={handleToday}
              variant="outline" className="min-h-10"
            >
              Today
            </Button>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={handlePrevMonth}
              aria-label="Previous month" variant="outline" size="icon" className="size-10"
            >
              ←
            </Button>
            <Button
              onClick={handleNextMonth}
              aria-label="Next month" variant="outline" size="icon" className="size-10"
            >
              →
            </Button>
          </div>
        </div>

        {/* Day Headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {dayLabels.map((label) => (
            <div key={label} className="text-center text-xs font-medium text-muted-foreground py-2">
              {label}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((day, i) => {
            if (day === null) {
              return <div key={`empty-${i}`} className="h-20 bg-surface rounded" />;
            }

            const cellDate = new Date(viewYear, viewMonth, day);
            const dateKey = `${viewYear}-${viewMonth}-${day}`;
            const dayEvents = eventsByDate.get(dateKey) || [];
            const todayCell = isToday(cellDate);
            const pastCell = isPast(cellDate) && !todayCell;

            const Cell = dayEvents.length ? Button : 'div';
            return (
              <Cell
                key={`day-${day}`}
                {...(dayEvents.length > 0 && {
                  'aria-label': `Open ${dayEvents[0].title} on ${cellDate.toLocaleDateString()}`,
                  variant: 'ghost' as const,
                  onClick: () => navigate(`/events/${dayEvents[0].id}`),
                })}
                className={`block h-auto min-h-20 min-w-0 rounded p-1 text-left align-top ${todayCell ? 'bg-accent ring-1 ring-ring' : pastCell ? 'bg-surface' : 'bg-muted'}`}
              >
                {/* Day Number */}
                <span className={`block text-xs font-medium mb-0.5 ${
                  todayCell ? 'font-bold' : pastCell ? 'text-muted-foreground' : 'text-foreground'
                }`}>
                  {day}
                </span>
                {/* Event Dots / Badges */}
                <span className="flex flex-wrap gap-0.5">
                  {dayEvents.slice(0, 3).map((event) => {
                    const cfg = eventTypes[event.type] || eventTypes.NONE;
                    return (
                      <EventBadge type={event.type}
                        key={event.id}
                        className="truncate px-1 py-0.5 text-xs leading-none"
                        title={`${cfg.icon} ${event.title}${event.company ? ` — ${event.company.name}` : ''}`}
                      >
                        {cfg.icon}
                      </EventBadge>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <span className="text-xs text-muted-foreground">
                      +{dayEvents.length - 3}
                    </span>
                  )}
                </span>
              </Cell>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
