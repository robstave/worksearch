import type { ComponentProps, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const styles = cva('rounded-lg border border-dashed p-6 text-center');

type Props = Omit<ComponentProps<'section'>, 'title'> & { title: ReactNode; description?: ReactNode };

export function EmptyState({ title, description, children, className, ...props }: Props) {
  return (
    <section className={cn(styles(), className)} {...props}>
      <h2 className="font-semibold text-foreground text-lg">{title}</h2>
      {description && <p className="text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}
