import type { ComponentProps, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const styles = cva('min-w-0 space-y-1');

type Props = Omit<ComponentProps<'header'>, 'title'> & { title: ReactNode; description?: ReactNode };

export function PageHeader({ title, description, children, className, ...props }: Props) {
  return (
    <header className={cn(styles(), className)} {...props}>
      <h1 className="font-semibold text-foreground text-2xl">{title}</h1>
      {description && <p className="text-muted-foreground">{description}</p>}
      {children}
    </header>
  );
}
