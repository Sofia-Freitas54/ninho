import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';

import { Toast } from '../components/Toast';
import { exitDelay } from '../lib/motion';
import { ToastContext, type ToastApi, type ToastOptions } from './ToastContext';

type Item = ToastOptions & { id: number; leaving?: boolean };

const MAX_VISIBLE = 3;

/**
 * Avisos do app inteiro. Toda mudança (criar, editar, excluir, reordenar…) chama
 * `useToast().success(...)`, e os erros `useToast().error(...)`.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Item[]>([]);
  const [bottomNav, setBottomNav] = useState(false);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const remove = () => setToasts((list) => list.filter((t) => t.id !== id));
    const delay = exitDelay(150);
    if (delay === 0) return remove();
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(remove, delay);
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      setToasts((list) => [...list, { ...options, id }].slice(-MAX_VISIBLE));
      const duration = options.duration ?? 4000;
      if (duration > 0)
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
      return id;
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (message) => show({ message, tone: 'success' }),
      error: (message) => show({ message, tone: 'error', duration: 6000 }),
      setBottomNav,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-label="Avisos"
        className={`pointer-events-none fixed inset-x-4 z-[60] flex flex-col gap-2 lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[400px] ${
          bottomNav
            ? 'bottom-[calc(160px+env(safe-area-inset-bottom))]'
            : 'bottom-[calc(16px+env(safe-area-inset-bottom))]'
        }`}
      >
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            tone={toast.tone}
            leaving={toast.leaving}
            action={
              toast.action && {
                label: toast.action.label,
                onClick: () => {
                  dismiss(toast.id);
                  toast.action?.onClick();
                },
              }
            }
            onClose={() => {
              dismiss(toast.id);
              toast.onClose?.();
            }}
          >
            {toast.message}
          </Toast>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
