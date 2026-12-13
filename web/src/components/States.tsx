import type { ReactNode } from 'react';

import { errorMessage } from '../api/errors';
import { Card } from './Card';
import { Notice } from './Notice';

/** "Carregando…" com o texto que a tela pedir. */
export function LoadingState({ children = 'Carregando…' }: { children?: ReactNode }) {
  return (
    <p role="status" className="text-moss py-10 text-center">
      {children}
    </p>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  return <Notice tone="error">{errorMessage(error)}</Notice>;
}

/** Tela vazia com título, explicação e um botão de ação. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <p className="text-lg font-bold">{title}</p>
      {children && <p className="text-moss max-w-sm text-sm">{children}</p>}
      {action}
    </Card>
  );
}
