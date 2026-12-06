import { createContext, useContext, useRef, type ReactNode, type RefObject } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { Button } from './button';
import { cn } from '@/lib/utils';

const PendingActionContext = createContext<RefObject<(() => void) | null> | null>(null);

export function RowActions({ label, children }: { label: string; children: ReactNode }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const pendingActionRef = useRef<(() => void) | null>(null);
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <Button ref={trigger} variant="ghost" size="icon" className="size-10" aria-label={label} title={label}
          onClick={event => event.stopPropagation()}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
          </svg>
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={4} collisionPadding={8} loop
          onCloseAutoFocus={event => {
            const action = pendingActionRef.current;
            if (!action) return;
            // A dialog opened by the action should restore focus to this row.
            event.preventDefault();
            pendingActionRef.current = null;
            trigger.current?.focus();
            action();
          }}
          onClick={event => event.stopPropagation()}
          className="z-50 min-w-44 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          <PendingActionContext.Provider value={pendingActionRef}>{children}</PendingActionContext.Provider>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function RowAction({ children, onSelect, destructive, disabled, asChild }: {
  children: ReactNode; onSelect?: () => void; destructive?: boolean; disabled?: boolean; asChild?: boolean;
}) {
  const pendingActionRef = useContext(PendingActionContext);
  return (
    <Menu.Item asChild={asChild} disabled={disabled} onSelect={() => {
      if (pendingActionRef) pendingActionRef.current = onSelect ?? null;
    }}
      className={cn('flex min-h-10 cursor-pointer items-center gap-2 rounded-sm px-3 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
        destructive && 'bg-destructive text-destructive-foreground data-highlighted:bg-destructive data-highlighted:text-destructive-foreground data-highlighted:underline')}>
      {children}
    </Menu.Item>
  );
}
