import { PrivateMarkdown } from '@/components/PrivateMarkdown';
import { WORK_LOCATIONS } from '@/lib/workLocation';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import type { ApplicationDetail, WorkLocationType } from '@/api';
import { CompanyTypeahead } from '@/components/CompanyTypeahead';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ApplicationDraft } from './applicationDraft';
import { getJobPostingHref } from './applicationDraft';

interface FieldsProps {
  draft: ApplicationDraft;
  update: <K extends keyof ApplicationDraft>(key: K, value: ApplicationDraft[K]) => void;
  application: ApplicationDetail | null;
  companyName?: string;
  saving: boolean;
  editingUrl: boolean;
  setEditingUrl: (editing: boolean) => void;
}

const suggestedJobTitle = 'Senior Software Engineer';

const flags = [
  { key: 'easyApply', icon: '⚡', label: 'Easy Apply', hint: 'One-click or quick application.' },
  { key: 'coverLetter', icon: '📝', label: 'Cover Letter', hint: 'Application required a cover letter.' },
  { key: 'hot', icon: '🔥', label: 'Hot', hint: 'High priority opportunity.' },
  { key: 'shady', icon: '⚠️', label: 'Shady', hint: 'A listing that seems sketchy: too vague, possibly AI-generated, or possibly a ghost job.' },
  { key: 'longShot', icon: '🎯', label: 'Long Shot', hint: 'Applied even though it’s unlikely to lead to an interview.' },
  { key: 'securityClearance', icon: '🔒', label: 'Security Clearance', hint: 'The listing involves a security clearance of any level, including Top Secret.' },
] as const;

export function ApplicationFields({ draft, update, application, companyName, saving, editingUrl, setEditingUrl }: FieldsProps) {
  const [editingNotes, setEditingNotes] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const savedUrl = application?.jobReqUrl?.trim() || '';
  const href = savedUrl && getJobPostingHref(savedUrl);

  function addTag() {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !draft.tags.includes(tag)) update('tags', [...draft.tags, tag]);
    setTagInput('');
  }

  function toggleUrl(edit: boolean) {
    update('jobReqUrl', savedUrl);
    setEditingUrl(edit);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Label htmlFor="applied-at">Applied Date</Label>
        {!application && <p id="applied-hint" className="text-sm text-muted-foreground">Only for APPLIED applications.</p>}
        <Input id="applied-at" type="date" className="min-h-10" value={draft.appliedAt}
          aria-describedby={application ? undefined : 'applied-hint'}
          onChange={e => update('appliedAt', e.target.value)} />
      </div>
      {!application && (
        <div className="space-y-1">
          <Label htmlFor="application-company">Company (required)</Label>
          <CompanyTypeahead id="application-company" value={draft.companyId}
            onChange={id => update('companyId', id)} initialCompanyName={companyName} />
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor="job-title">Job Title (required)</Label>
        <Input id="job-title" required value={draft.jobTitle} onChange={e => update('jobTitle', e.target.value)}
          className="min-h-10" placeholder={`e.g., ${suggestedJobTitle}`} />
        <Button type="button" variant="outline" size="sm" className="min-h-10" disabled={saving}
          onClick={() => update('jobTitle', suggestedJobTitle)}>
          Use {suggestedJobTitle}
        </Button>
      </div>
      <div className="space-y-1">
        <Label htmlFor="job-posting-url">Job Posting URL</Label>
        {savedUrl && !editingUrl ? (
          <div className="flex flex-wrap items-center gap-2">
            {href ? (
              <a id="job-posting-url" href={href} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-10 min-w-0 max-w-full items-center wrap-anywhere text-primary underline focus-visible:outline-ring">
                {savedUrl}
              </a>
            ) : <span className="min-w-0 wrap-anywhere">{savedUrl}</span>}
            <Button type="button" variant="outline" className="min-h-10" disabled={saving}
              onClick={() => toggleUrl(true)}>Edit link</Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Input id="job-posting-url" inputMode="url" className="min-h-10" disabled={saving} autoFocus={editingUrl}
              value={draft.jobReqUrl} onChange={e => update('jobReqUrl', e.target.value)} placeholder="https://..." />
            {editingUrl && savedUrl && (
              <Button type="button" variant="outline" className="min-h-10" disabled={saving}
                onClick={() => toggleUrl(false)}>Cancel</Button>
            )}
          </div>
        )}
      </div>
      <div className="space-y-1">
        <Label htmlFor="salary-range">Salary Range</Label>
        <Input id="salary-range" className="min-h-10" value={draft.salaryRange} onChange={e => update('salaryRange', e.target.value)}
          placeholder="e.g., $120k–$150k posted, asked for $145k" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="salary-requirements">Salary Requirements</Label>
        <Input id="salary-requirements" className="min-h-10" value={draft.salaryRequirements}
          onChange={e => update('salaryRequirements', e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="work-location">Work Location</Label>
        <Select id="work-location" className="min-h-10" value={draft.workLocation}
          onChange={e => update('workLocation', e.target.value as WorkLocationType | '')}>
          <option value="">Not specified</option>
          {Object.entries(WORK_LOCATIONS).map(([id, location]) => <option key={id} value={id}>{location.label}</option>)}
        </Select>
      </div>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
        <legend className="sr-only">Application flags</legend>
        {flags.map(({ key, icon, label, hint }) => (
          <Label key={key} className="flex min-h-10 cursor-pointer items-center gap-2" title={hint}>
            <Input type="checkbox" className="size-4 shrink-0 p-0 accent-primary"
              checked={draft[key]} onChange={e => update(key, e.target.checked)} aria-describedby={key + '-hint'} />
            <span><span aria-hidden="true">{icon}</span> {label}</span>
            <span id={key + '-hint'} className="sr-only">{hint}</span>
          </Label>
        ))}
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="application-tag">Tags</Label>
        {draft.tags.length > 0 && (
          <ul aria-label="Application tags" className="flex flex-wrap gap-2">
            {draft.tags.map(tag => (
              <li key={tag} className="max-w-full">
                <Badge className="items-center gap-1 py-0 pr-0">
                  <span className="min-w-0 wrap-anywhere">{tag}</span>
                  <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label={`Remove tag ${tag}`}
                    onClick={() => update('tags', draft.tags.filter(item => item !== tag))}>×</Button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <Input id="application-tag" className="min-h-10" value={tagInput} onChange={e => setTagInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
            placeholder="Add tag and press Enter" />
          <Button type="button" variant="secondary" className="min-h-10" onClick={addTag}>Add</Button>
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="application-notes">Job Description</Label>
          {application && <Button type="button" variant="outline" className="min-h-10"
            onClick={() => setEditingNotes(!editingNotes)}>{editingNotes ? 'Preview' : 'Edit'}</Button>}
        </div>
        {!application || editingNotes ? (
          <Textarea id="application-notes" rows={10} className="font-mono" value={draft.description}
            onChange={e => update('description', e.target.value)} placeholder="Add job description, requirements... (Markdown supported)" />
        ) : (
          <div className="prose prose-sm dark:prose-invert max-w-none min-h-40 overflow-x-auto wrap-anywhere rounded-md border border-border bg-surface p-4">
            {draft.description ? <ReactMarkdown>{draft.description}</ReactMarkdown>
              : <p className="text-muted-foreground">No description yet. Click Edit to add one.</p>}
          </div>
        )}
      </div>
      <PrivateMarkdown id="other-notes" label="Other Notes" value={draft.otherNotes} disabled={saving}
        change={text => update('otherNotes', text)} placeholder="Optional interview notes or skill clarifications (Markdown supported)" />
    </div>
  );
}
