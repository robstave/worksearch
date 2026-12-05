import { notesApi, type Note } from '../api';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { ResourceList } from './ResourcesLayout/ResourceList';

async function copyNoteValue(value: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Try the selection-based copy if the Clipboard API rejects the write.
    }
  }

  const focusedElement = document.activeElement;
  const field = document.createElement('textarea');
  field.value = value;
  field.readOnly = true;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);

  try {
    field.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    if (focusedElement instanceof HTMLElement) {
      focusedElement.focus({ preventScroll: true });
    }
  }
}

export function ResourceNotesPage() {
  const toast = useToast();
  return <ResourceList<Note> title="Notes" singular="Note" basePath="/resources/notes" list={notesApi.list}
    columns={[
      { title: 'Value', width: 'w-[42%]', render: note => <span className="block truncate">{note.value}</span> },
      { title: 'Copy', width: 'w-[17%]', render: note => note.value && (
        <Button variant="outline" className="min-h-10" onClick={async () => {
          const copied = await copyNoteValue(note.value ?? '');
          toast(copied ? 'Copied' : 'Copy failed', copied ? 'success' : 'destructive');
        }}>Copy<span className="sr-only"> value to clipboard</span></Button>
      ) },
    ]} />;
}
