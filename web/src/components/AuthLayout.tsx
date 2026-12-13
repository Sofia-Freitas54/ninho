import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Logo } from './Logo';

type Props = {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
};

/**
 * Molde das telas de entrada.
 * - Celular: uma coluna com 20 px de margem; o botão principal fica no rodapé (FormFooter).
 * - Computador (≥ 1024 px): à esquerda o bege com o logo e a frase; à direita o formulário
 *   em branco com 640 px.
 */
export function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <div className="bg-background text-evergreen min-h-dvh lg:grid lg:grid-cols-[1fr_640px]">
      <aside className="hidden flex-col justify-between p-12 lg:flex">
        <Link to="/" className="flex items-center gap-3 self-start">
          <Logo size={48} />
          <span className="text-2xl font-extrabold">Ninho</span>
        </Link>
        <p className="max-w-md text-5xl leading-[1.1] font-extrabold tracking-tight">
          Seu enxoval organizado por cômodo.
        </p>
        <p className="text-moss text-sm">Do primeiro garfo ao último lençol.</p>
      </aside>

      <main className="lg:bg-surface flex min-h-dvh flex-col px-5 pt-8 lg:justify-center lg:px-20 lg:py-16">
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col lg:flex-none">
          <Logo size={48} className="mb-8 lg:hidden" />
          <h1 className="text-[30px] leading-9 font-extrabold tracking-tight">{title}</h1>
          {subtitle && <div className="text-moss mt-2 text-base leading-6">{subtitle}</div>}
          <div className="mt-8 flex flex-1 flex-col">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Rodapé do formulário: no celular gruda no fim da tela; no computador fica logo abaixo. */
export function FormFooter({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background lg:bg-surface sticky bottom-0 -mx-5 mt-auto flex flex-col gap-3 px-5 pt-4 pb-6 lg:static lg:mx-0 lg:mt-8 lg:px-0 lg:pb-0">
      {children}
    </div>
  );
}
