import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  action?: { label: string; onClick: () => void };
  onClose: () => void;
};

/**
 * Aviso flutuante. No computador fica no canto inferior direito; no celular, embaixo,
 * com 16 px de margem e acima da área segura. Entra subindo com fade (250 ms), sem
 * animação para quem pediu menos movimento.
 */
export function Toast({ children, action, onClose }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-surface border-sage text-evergreen fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom))] z-50 flex items-start gap-3 rounded-2xl border p-4 shadow-[0_8px_24px_rgba(31,59,46,0.12)] motion-safe:animate-[toast-in_250ms_ease-out] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[400px]"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="text-moss mt-0.5 size-5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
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
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar aviso"
        className="text-moss hover:bg-lime/40 -m-1 flex size-8 shrink-0 items-center justify-center rounded-full"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
