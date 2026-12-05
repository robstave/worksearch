import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { EventNotes } from './EventPage/EventNotes';
import { eventsApi, companiesApi, applicationsApi } from '../api';
import type { CalendarEvent, CalendarEventType, Company, Application } from '../api';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';

import { EVENT_TYPE_OPTIONS, REPLY_EVENT_TYPES } from './EventPage/eventTypes';

// Helper to format date for datetime-local input (preserves local timezone)
const formatDateTimeLocal = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export function EventPage() {
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isNew = id === 'new';

  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // Form state
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<CalendarEventType>('NONE');
  const [scheduledAt, setScheduledAt] = useState('');
  const [notesMd, setNotesMd] = useState('');
  const [isNotesEditing, setIsNotesEditing] = useState(false);
  const [companyId, setCompanyId] = useState('');
  const [applicationId, setApplicationId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [createFollowUp, setCreateFollowUp] = useState(false);
  const [followUpAt, setFollowUpAt] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load companies and applications for selectors
        const [companiesRes, applicationsRes] = await Promise.all([
          companiesApi.list({ limit: 200 }),
          applicationsApi.list({ limit: 200 }),
        ]);
        setCompanies(companiesRes.items);
        setApplications(applicationsRes.items);

        if (!isNew && id) {
          const eventData = await eventsApi.get(id);
          setEvent(eventData);
          setTitle(eventData.title);
          setEventType(eventData.type);
          setScheduledAt(formatDateTimeLocal(new Date(eventData.scheduledAt)));
          setNotesMd(eventData.notesMd || '');
          setCompanyId(eventData.companyId || '');
          setApplicationId(eventData.applicationId || '');
          setConfirmed(eventData.confirmed ?? false);
        } else if (isNew) {
          // Check if pre-filled from navigation state
          const state = location.state as {
            companyId?: string;
            companyName?: string;
            applicationId?: string;
            applicationTitle?: string;
            eventType?: CalendarEventType;
          } | null;
          if (state?.companyId) setCompanyId(state.companyId);
          if (state?.applicationId) setApplicationId(state.applicationId);
          if (state?.eventType) setEventType(state.eventType);
          // Default scheduled time to now + 1 hour, rounded to next hour
          const defaultTime = new Date();
          defaultTime.setHours(defaultTime.getHours() + 1, 0, 0, 0);
          setScheduledAt(formatDateTimeLocal(defaultTime));
          // Auto-set title based on context
          if (state?.applicationTitle) {
            setTitle(`${state.applicationTitle}`);
          } else if (state?.companyName) {
            setTitle(`${state.companyName}`);
          }
          setIsNotesEditing(true);
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to load data', 'destructive');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id, isNew, location.state, toast]);

  // When application changes, auto-set company
  const handleApplicationChange = (appId: string) => {
    setApplicationId(appId);
    if (appId) {
      const app = applications.find((a) => a.id === appId);
      if (app) {
        setCompanyId(app.company.id);
      }
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast('Title is required', 'destructive');
      return;
    }
    if (!scheduledAt) {
      toast('Date and time are required', 'destructive');
      return;
    }

    setSaving(true);

    try {
      const isReplyType = REPLY_EVENT_TYPES.includes(eventType);
      const payload = {
        title: title.trim(),
        type: eventType,
        scheduledAt: new Date(scheduledAt).toISOString(),
        notesMd: notesMd.trim() || undefined,
        companyId: companyId || undefined,
        applicationId: applicationId || undefined,
        ...(isReplyType && { confirmed }),
        ...(isReplyType && createFollowUp && {
          createFollowUp: true,
          followUpAt: followUpAt ? new Date(followUpAt).toISOString() : undefined,
        }),
      };
      if (isNew) {
        await eventsApi.create(payload);
        toast('Event created', 'success');
      } else if (id) {
        await eventsApi.update(id, payload);
        toast('Event saved', 'success');
      }
      navigate('/calendar');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save', 'destructive');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id || isNew) return;
    if (!await requestConfirmation({
      title: 'Delete this event?',
      description: 'This cannot be undone.',
    })) return;

    setSaving(true);
    try {
      await eventsApi.delete(id);
      toast('Event deleted', 'success');
      navigate('/calendar');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete', 'destructive');
      setSaving(false);
    }
  };

  if (loading) {
    return <div role="status" aria-label="Loading event" className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-10 w-40" /><Skeleton className="h-96" /></div>;
  }

  // Filter applications by selected company if one is set
  const filteredApplications = companyId
    ? applications.filter((a) => a.company.id === companyId)
    : applications;

  return (
    <div className="max-w-4xl mx-auto">
      {confirmationDialog}
      <Button asChild variant="link" className="mb-2 min-h-10 px-0">
        <Link to="/calendar">← Back to Calendar</Link>
      </Button>
      <PageHeader title={isNew ? 'New Event' : 'Edit Event'} className="mb-6" />
      <Card>
        <div className="space-y-4">
          {/* Title */}
          <div>
            <Label htmlFor="title" className="mb-1">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-10"
              placeholder="e.g., Phone screen with Google"
            />
          </div>

          {/* Type and Date row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Event Type */}
            <div>
              <Label htmlFor="eventType" className="mb-1">
                Event Type
              </Label>
              <Select id="eventType"
                value={eventType}
                onChange={(e) => setEventType(e.target.value as CalendarEventType)}
                className="min-h-10"
              >
                {EVENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.icon} {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            {/* Scheduled Date/Time */}
            <div>
              <Label htmlFor="scheduledAt" className="mb-1">
                Date & Time <span className="text-destructive">*</span>
              </Label>
              <Input id="scheduledAt"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="min-h-10"
              />
            </div>
          </div>

          {/* Confirmed + Follow-up (only for reply-type events) */}
          {REPLY_EVENT_TYPES.includes(eventType) && (
            <div className="p-4 bg-surface rounded-lg border border-border space-y-3">
              <div className="flex items-center gap-3">
                <Input
                  id="confirmed"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="size-5 shrink-0 p-0 accent-primary"
                />
                <Label htmlFor="confirmed" className="flex min-h-10 flex-1 cursor-pointer items-center select-none">
                  ✓ Confirmed — I have replied / acknowledged this event
                </Label>
              </div>
              <div className="flex items-center gap-3">
                <Input
                  id="createFollowUp"
                  type="checkbox"
                  checked={createFollowUp}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setCreateFollowUp(checked);
                    if (checked && !followUpAt && scheduledAt) {
                      const d = new Date(scheduledAt);
                      d.setDate(d.getDate() + 7);
                      setFollowUpAt(formatDateTimeLocal(d));
                    }
                  }}
                  className="size-5 shrink-0 p-0 accent-primary"
                />
                <Label htmlFor="createFollowUp" className="flex min-h-10 flex-1 cursor-pointer items-center select-none">
                  📞 Schedule follow-up event (thank-you / check-in)
                </Label>
              </div>
              {createFollowUp && (
                <div className="ml-7">
                  <Label htmlFor="followUpAt" className="mb-1">Follow-up date &amp; time</Label>
                  <Input id="followUpAt"
                    type="datetime-local"
                    value={followUpAt}
                    onChange={(e) => setFollowUpAt(e.target.value)}
                    className="min-h-10"
                  />
                </div>
              )}
            </div>
          )}

          {/* Company Selector */}
          <div>
            <Label htmlFor="companyId" className="mb-1">
              Company <span className="text-xs text-muted-foreground">(optional)</span>
            </Label>
            <Select id="companyId"
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value);
                // Clear application if company changes
                if (e.target.value !== companyId) {
                  setApplicationId('');
                }
              }}
              className="min-h-10"
            >
              <option value="">No company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </div>

          {/* Application Selector */}
          <div>
            <Label htmlFor="applicationId" className="mb-1">
              Application <span className="text-xs text-muted-foreground">(optional)</span>
            </Label>
            <Select id="applicationId"
              value={applicationId}
              onChange={(e) => handleApplicationChange(e.target.value)}
              className="min-h-10"
            >
              <option value="">No application</option>
              {filteredApplications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.company.name} — {a.jobTitle}
                </option>
              ))}
            </Select>
          </div>

          <EventNotes value={notesMd} isNew={isNew} editing={isNotesEditing}
            onChange={setNotesMd} onToggle={() => setIsNotesEditing(!isNotesEditing)} />

          {/* Association info for existing events */}
          {!isNew && event && (event.company || event.application) && (
            <div className="flex flex-wrap gap-2 text-sm text-muted-foreground pt-2 border-t border-border">
              {event.company && (
                <Link
                  to={`/companies/${event.company.id}`}
                  className="inline-flex min-h-10 min-w-0 items-center break-all text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  🏢 {event.company.name}
                </Link>
              )}
              {event.application && (
                <Link
                  to={`/applications/${event.application.id}`}
                  className="inline-flex min-h-10 min-w-0 items-center break-all text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  📄 {event.application.jobTitle}
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-8 pt-6 border-t border-border">
          <div>
            {!isNew && (
              <Button
                onClick={handleDelete}
                disabled={saving}
                variant="destructive" className="min-h-10"
              >
                Delete Event
              </Button>
            )}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-10"><Link to="/calendar">Cancel</Link></Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="min-h-10"
            >
              {saving ? 'Saving...' : isNew ? 'Create Event' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
