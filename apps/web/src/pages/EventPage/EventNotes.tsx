import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Props = {
  value: string;
  isNew: boolean;
  editing: boolean;
  onToggle: () => void;
  onChange: (note: string) => void;
};

export function EventNotes({ value, isNew, editing, onToggle, onChange }: Props) {
  return (
    <section>
      <div className="mb-1 flex items-center justify-between">
        <Label htmlFor="event-notes">Notes</Label>
        {!isNew && <Button variant="ghost" className="min-h-10" onClick={onToggle}>{editing ? 'Preview' : 'Edit'}</Button>}
      </div>
      {isNew || editing ? (
        <Textarea id="event-notes" value={value} onChange={e => onChange(e.target.value)}
          rows={6} className="font-mono" placeholder="Add notes (supports Markdown)..." />
      ) : (
        <div className="prose dark:prose-invert max-w-none overflow-x-auto break-words rounded-md bg-surface p-3 text-foreground prose-headings:text-foreground prose-strong:text-foreground prose-a:text-primary">
          {value ? <ReactMarkdown>{value}</ReactMarkdown> : <p className="text-muted-foreground">No notes yet. Choose Edit to add notes.</p>}
        </div>
      )}
    </section>
  );
}
