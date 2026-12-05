import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const styles = cva('inline-flex max-w-full rounded-md px-2 py-1 text-xs font-medium', {
  variants: { variant: {
    secondary: 'bg-secondary text-secondary-foreground',
    success: 'bg-success text-success-foreground',
    warning: 'bg-warning text-warning-foreground',
    info: 'bg-info text-info-foreground',
    destructive: 'bg-destructive text-destructive-foreground',
  } },
  defaultVariants: { variant: 'secondary' },
});

export function Badge({ variant, className, ...props }: ComponentProps<'span'> & VariantProps<typeof styles>) {
  return <span className={cn(styles({ variant }), className)} {...props} />;
}
