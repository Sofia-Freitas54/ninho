import type { ReactNode } from 'react';

import type { Priority } from '../api/types';
import { PRIORITY_LABEL } from '../lib/format';

/** Etiqueta pequena em pílula (24 px). */
export function Chip({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center rounded-full border-[1.5px] px-2.5 text-xs font-semibold ${className}`}
    >
      {children}
    </span>
  );
}

const STYLES: Record<Priority, string> = {
  alta: 'bg-evergreen text-white border-evergreen',
  media: 'bg-lime text-evergreen border-lime',
  baixa: 'bg-surface text-moss border-sage',
};

export function PriorityChip({ priority }: { priority: Priority }) {
  return <Chip className={STYLES[priority]}>{PRIORITY_LABEL[priority]}</Chip>;
}

/** Selo dos itens que a casa já tem. */
export function OwnedChip() {
  return <Chip className="bg-background text-moss border-sage">Já temos</Chip>;
}
