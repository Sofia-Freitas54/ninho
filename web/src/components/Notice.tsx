import type { ReactNode } from 'react';

type Props = { tone: 'success' | 'error' | 'info'; children: ReactNode };

const TONES = {
  success: 'bg-lime text-evergreen rounded-full px-5 py-3',
  error: 'border-terracota/40 bg-[#fbefeb] text-terracota rounded-xl border px-4 py-3',
  info: 'bg-surface text-evergreen border-sage rounded-xl border px-4 py-3',
};

/** Aviso de sucesso (pílula lima), erro (terracota) ou informação. */
export function Notice({ tone, children }: Props) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`text-sm leading-5 font-medium ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
