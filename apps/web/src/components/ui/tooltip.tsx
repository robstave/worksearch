import { useState, type ReactElement } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';

export function BadgeTooltip({ text, children, disableHoverableContent }: { text: string; children: ReactElement; disableHoverableContent?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Root disableHoverableContent={disableHoverableContent} open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger asChild
        onClick={event => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}>
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={5} collisionPadding={8}
          className="z-50 max-w-72 whitespace-pre-line wrap-anywhere rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
          {text}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
