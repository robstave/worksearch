import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { Button } from './button';
import { ToastContext, type ToastTone } from './use-toast';

const styles = cva('flex items-center gap-3 rounded-lg border-l-4 bg-surface-raised p-3 text-foreground shadow-lg', {
  variants: { tone: { info: 'border-l-info', success: 'border-l-success', destructive: 'border-l-destructive' } },
});

type Notice = { id: number; message: string; tone: ToastTone };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Notice[]>([]);
  const id = useRef(0);
  const toast = useCallback((message: string, tone: ToastTone = 'info') => {
    const notice = { id: ++id.current, message, tone };
    setQueue(current => [...current, notice]);
  }, []);
  const current = queue[0];
  const dismiss = useCallback(() => setQueue(items => items.slice(1)), []);
  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(dismiss, 7000);
    return () => window.clearTimeout(timer);
  }, [current, dismiss]);
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div role="status" aria-atomic="true" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm sm:left-auto">
        {current && <div key={current.id} className={styles({ tone: current.tone })}>
          <span className="min-w-0 flex-1 break-words">{current.message}</span>
          <Button type="button" variant="ghost" size="icon" aria-label="Dismiss notification" onClick={dismiss}>×</Button>
        </div>}
      </div>
    </ToastContext.Provider>
  );
}
