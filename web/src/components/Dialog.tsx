import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { exitDelay } from '../lib/motion';

import { IconButton } from './Button';
import { IconClose } from './icons';

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Rodapé fixo (botões). No celular fica grudado embaixo da folha. */
  footer?: ReactNode;
  size?: 'md' | 'sm';
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Pop-up modal.
 * - Computador: centralizado, 560 px, branco, raio 24, fundo escurecido 35 %.
 * - Celular: folha que sobe de baixo, em tela cheia.
 * Fecha no X, no Esc e no clique fora. Animação de 250 ms (desligada para quem pede menos
 * movimento). O foco fica preso dentro e volta para onde estava ao fechar.
 */
export function Dialog({ title, onClose, children, footer, size = 'md' }: Props) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Fecha com animação de saída (180 ms); sem animação para quem pede menos movimento
  const requestClose = useCallback(() => {
    setClosing(true);
    const delay = exitDelay(180);
    if (delay === 0) onCloseRef.current();
    else setTimeout(() => onCloseRef.current(), delay);
  }, []);
  const close = useRef(requestClose);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const first = panel.current?.querySelector<HTMLElement>(
      'input:not([type="hidden"]), select, textarea',
    );
    (first ?? panel.current)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close.current();
      }
      if (event.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (items.length === 0) return;
        const [firstItem, lastItem] = [items[0], items[items.length - 1]];
        if (event.shiftKey && document.activeElement === firstItem) {
          event.preventDefault();
          lastItem.focus();
        } else if (!event.shiftKey && document.activeElement === lastItem) {
          event.preventDefault();
          firstItem.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  const width = size === 'md' ? 'sm:w-[560px]' : 'sm:w-[440px]';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        data-testid="dialog-backdrop"
        className={`absolute inset-0 bg-[rgba(31,59,46,0.35)] ${
          closing
            ? 'motion-safe:animate-[fade-out_180ms_ease-in_forwards]'
            : 'motion-safe:animate-[fade-in_250ms_ease-out]'
        }`}
        onClick={requestClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-surface text-evergreen relative flex h-full w-full flex-col outline-none sm:h-auto sm:max-h-full sm:rounded-3xl sm:shadow-[0_24px_64px_rgba(31,59,46,0.18)] ${
          closing
            ? 'motion-safe:animate-[sheet-out_180ms_ease-in_forwards] sm:motion-safe:animate-[dialog-out_180ms_ease-in_forwards]'
            : 'motion-safe:animate-[sheet-in_250ms_ease-out] sm:motion-safe:animate-[dialog-in_250ms_ease-out]'
        } ${width}`}
      >
        <header className="border-beige flex items-center justify-between gap-4 border-b px-5 py-4 sm:border-0 sm:px-8 sm:pt-7 sm:pb-2">
          <h2 id={titleId} className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {title}
          </h2>
          <IconButton label="Fechar" onClick={requestClose} className="-mr-2">
            <IconClose className="size-5" />
          </IconButton>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-8">{children}</div>
        {footer && (
          <footer className="border-beige flex flex-col-reverse gap-3 border-t px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:border-0 sm:px-8 sm:pt-2 sm:pb-7 [&>*]:sm:w-auto [&>*]:sm:px-8">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
