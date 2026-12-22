import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

type Props = {
  id: string;
  label: string;
  value: string;
  change: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function PrivateMarkdown({ id, label, value, change, disabled, placeholder }: Props) {
  const [preview, setPreview] = useState(false);
  return <div className="space-y-1">
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Button type="button" variant="outline" disabled={disabled} onClick={() => setPreview(!preview)}>
        {preview ? 'Edit' : 'Preview'} {label}
      </Button>
    </div>
    {preview ? <div id={id} className="prose prose-sm dark:prose-invert max-w-none min-h-24 wrap-anywhere rounded-md border border-border p-4">
      {value ? <ReactMarkdown skipHtml disallowedElements={['img', 'a']} unwrapDisallowed>{value}</ReactMarkdown>
        : <p className="text-muted-foreground">No {label} yet.</p>}
    </div> : <Textarea id={id} rows={7} maxLength={20000} className="font-mono" disabled={disabled}
      value={value} onChange={e => change(e.target.value)} placeholder={placeholder} />}
  </div>;
}
