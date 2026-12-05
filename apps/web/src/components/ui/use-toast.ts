import { createContext, useContext } from 'react';

export type ToastTone = 'info' | 'success' | 'destructive';
export const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(null);

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('useToast requires ToastProvider');
  return toast;
}
