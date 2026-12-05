import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog, type ConfirmOptions } from './confirm-dialog';

export function useConfirmDialog() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolve = useRef<((accepted: boolean) => void) | null>(null);
  useEffect(() => () => resolve.current?.(false), []);

  function requestConfirmation(options: ConfirmOptions) {
    resolve.current?.(false);
    return new Promise<boolean>(done => {
      resolve.current = done;
      setOptions(options);
    });
  }

  function finish(accepted: boolean) {
    resolve.current?.(accepted);
    resolve.current = null;
    setOptions(null);
  }

  const confirmationDialog = options && (
    <ConfirmDialog {...options} open onConfirm={() => finish(true)} onCancel={() => finish(false)} />
  );
  return { requestConfirmation, confirmationDialog };
}
