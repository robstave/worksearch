import { useState } from 'react';
import { StarIcon } from '@/components/ui/icons';
import { useToast } from '@/components/ui/use-toast';
import ReactMarkdown from 'react-markdown';
import { jobBoardsApi, type JobBoard } from '../api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ResourceList } from './ResourcesLayout/ResourceList';

function StarButton({ board, onSaved }: { board: JobBoard; onSaved: (board: JobBoard) => void }) {
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const label = `Star ${board.name}`;
  return (
    <Button variant="ghost" size="icon" className={board.starred ? 'size-10 text-warning' : 'size-10 text-muted-foreground'}
      aria-label={label} title={label} aria-pressed={board.starred} disabled={saving} onClick={async event => {
        event.stopPropagation();
        setSaving(true);
        try {
          onSaved(await jobBoardsApi.update(board.id, { starred: !board.starred }));
        } catch (error) {
          toast(error instanceof Error ? error.message : 'Failed to update favorite', 'destructive');
        } finally {
          setSaving(false);
        }
      }}>
      <StarIcon filled={board.starred} />
    </Button>
  );
}

function JobBoardNotes({ name, notes }: { name: string; notes: string }) {
  if (!notes.trim()) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" title={notes} aria-label={`View notes for ${name}`}
          className="min-h-10 max-w-full justify-start px-1"><span className="truncate">{notes}</span></Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} onClick={event => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <DialogTitle className="min-w-0 break-words font-semibold">Notes for {name}</DialogTitle>
          <DialogClose asChild><Button variant="outline" className="min-h-10">Close</Button></DialogClose>
        </div>
        <div className="prose prose-sm max-w-none overflow-x-auto break-words dark:prose-invert">
          <ReactMarkdown>{notes}</ReactMarkdown>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function JobBoardsPage() {
  return <ResourceList<JobBoard, 'starred'> title="Job Boards" singular="Job Board" basePath="/job-boards" list={jobBoardsApi.list}
    columns={[
      { title: 'Starred', width: 'w-24', sort: 'starred', render: (board, onSaved) => <StarButton board={board} onSaved={onSaved} /> },
      { title: 'Link', width: 'w-[26%]', render: board => board.link && (
        <a href={board.link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 max-w-full items-center text-primary hover:underline">
          <span className="truncate">{board.link}</span>
        </a>
      ) },
      { title: 'Notes', width: 'w-1/4', render: board => <JobBoardNotes name={board.name} notes={board.notesMd ?? ''} /> },
    ]} />;
}
