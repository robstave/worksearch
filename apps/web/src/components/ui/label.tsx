import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const styles = cva('block text-sm font-medium text-foreground');

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn(styles(), className)} {...props} />;
}
