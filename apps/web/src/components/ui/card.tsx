import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const styles = cva('min-w-0 rounded-lg border bg-surface-raised p-5 text-foreground sm:p-6');

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn(styles(), className)} {...props} />;
}
