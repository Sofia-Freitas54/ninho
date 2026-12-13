import { createContext, useContext, type ReactNode } from 'react';

import type { ToastTone } from '../components/Toast';

export type ToastOptions = {
  message: ReactNode;
  tone?: ToastTone;
  action?: { label: string; onClick: () => void };
  /** Some sozinho depois de X ms (padrão 4 s). 0 = só fecha no X. */
  duration?: number;
  /** Chamado quando a pessoa fecha no X. */
  onClose?: () => void;
};

export type ToastApi = {
  show: (options: ToastOptions) => number;
  success: (message: ReactNode) => number;
  error: (message: ReactNode) => number;
  dismiss: (id: number) => void;
  /** Telas com barra inferior no celular sobem os avisos para não cobrir a barra. */
  setBottomNav: (visible: boolean) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast precisa estar dentro do ToastProvider');
  return api;
}
