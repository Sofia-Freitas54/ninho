import type { ReactNode } from 'react';

import { IconButton } from './Button';
import { IconCheck, IconClose, IconInfo, IconWarning } from './icons';

export type ToastTone = 'success' | 'error' | 'info';

type Props = {
  tone?: ToastTone;
  children: ReactNode;
  action?: { label: string; onClick: () => void };
  onClose: () => void;
  /** Saindo: toca a animação de saída antes de sumir. */
  leaving?: boolean;
};

const ICONS = {
  success: { Icon: IconCheck, className: 'bg-leaf text-white' },
  error: { Icon: IconWarning, className: 'bg-terracota text-white' },
  info: { Icon: IconInfo, className: 'text-moss' },
};

/**
 * Aviso flutuante (fundo branco, borda sage). Fica dentro do ToastViewport, que posiciona
 * no canto inferior direito (computador) ou embaixo, na largura toda (celular).
 */
export function Toast({ tone = 'success', children, action, onClose, leaving = false }: Props) {
  const { Icon, className } = ICONS[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`bg-surface text-evergreen pointer-events-auto flex w-full items-start gap-3 rounded-2xl border p-4 shadow-[0_8px_24px_rgba(31,59,46,0.12)] ${
        leaving
          ? 'motion-safe:animate-[toast-out_150ms_ease-in_forwards]'
          : 'motion-safe:animate-[toast-in_250ms_ease-out]'
      } ${tone === 'error' ? 'border-terracota/50' : 'border-sage'}`}
    >
      <span
        aria-hidden="true"
        className={`mt-px flex size-5 shrink-0 items-center justify-center rounded-full ${className}`}
      >
        <Icon className={tone === 'info' ? 'size-5' : 'size-3'} />
      </span>
      <div className="flex flex-1 flex-col gap-3">
        <p className="text-sm leading-5 font-medium">{children}</p>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="bg-moss focus-visible:outline-moss self-start rounded-full px-4 py-2 text-sm font-semibold text-white hover:bg-[#33502f] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {action.label}
          </button>
        )}
      </div>
      <IconButton label="Fechar aviso" size="sm" onClick={onClose} className="-m-1">
        <IconClose className="size-4" />
      </IconButton>
    </div>
  );
}
