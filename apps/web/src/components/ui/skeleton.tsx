import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const styles = cva('rounded-md bg-muted motion-safe:animate-pulse');

export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div aria-hidden="true" className={cn(styles(), className)} {...props} />;
}
