import { Link } from 'react-router-dom';
import type { ComponentProps } from 'react';
import type { CalendarEvent, CalendarEventType } from '@/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { eventTypes } from './eventTypes';

export function EventBadge({ type, ...props }: { type: CalendarEventType } & ComponentProps<'span'>) {
  const config = eventTypes[type] ?? eventTypes.NONE;
  return <Badge variant={config.variant} {...props}>{props.children ?? config.label}</Badge>;
}

type Props = { events: CalendarEvent[]; onDelete?: (id: string) => void };
export function EventList({ events, onDelete }: Props) {
  return (
    <Card>
      <h2 className="mb-4 text-xl font-semibold">
        {onDelete ? 'Upcoming Events' : 'Recent Past Events'}
        {events.length > 0 && <span className="ml-1 text-sm text-muted-foreground">({events.length})</span>}
      </h2>
      {events.length === 0 && <EmptyState title="No upcoming events" description="Choose + New Event to schedule one." />}
      <ul className="space-y-2">
        {events.map(event => {
          const date = new Date(event.scheduledAt);
          const today = date.toDateString() === new Date().toDateString();
          const config = eventTypes[event.type] ?? eventTypes.NONE;
          return (
            <li key={event.id} className={`flex items-center gap-1 rounded-md bg-surface p-2 ${today ? 'ring-1 ring-ring' : ''}`}>
              <Link to={`/events/${event.id}`} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:gap-3">
                <span className="hidden text-lg sm:inline" title={config.label}>{config.icon}</span>
                <time dateTime={event.scheduledAt} className="w-16 shrink-0 text-center text-xs text-muted-foreground">
                  {today ? 'TODAY' : date.toLocaleDateString('default', { month: 'short', day: 'numeric' })}
                  {onDelete && <span className="block">{date.toLocaleTimeString('default', { hour: 'numeric', minute: '2-digit' })}</span>}
                </time>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <EventBadge type={event.type} />
                    <span className="min-w-0 break-words font-medium">{event.title}</span>
                    {onDelete && event.confirmed && <span className="text-sm font-bold" aria-label="Confirmed" title="Confirmed">✓</span>}
                  </div>
                  <div className="break-words text-xs text-muted-foreground">
                    {[event.company?.name, event.application?.jobTitle].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </Link>
              {onDelete && (
                <Button variant="ghost" size="icon" className="size-10 shrink-0" aria-label={`Delete ${event.title}`} onClick={() => onDelete(event.id)}>✕</Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
