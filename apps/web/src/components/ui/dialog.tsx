import * as Radix from '@radix-ui/react-dialog';
import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const Dialog = Radix.Root;
export const DialogTrigger = Radix.Trigger;
export const DialogTitle = Radix.Title;
export const DialogDescription = Radix.Description;
export const DialogClose = Radix.Close;

const panel = cva('relative w-full max-w-lg max-h-full overflow-y-auto rounded-lg border bg-surface-raised p-5 text-foreground shadow-lg focus-visible:outline-2 focus-visible:outline-ring sm:p-6');

export function DialogContent({ className, ...props }: ComponentProps<typeof Radix.Content>) {
  return (
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-50 grid place-items-center bg-scrim/70 p-4">
        <Radix.Content className={cn(panel(), className)} {...props} />
      </Radix.Overlay>
    </Radix.Portal>
  );
}
