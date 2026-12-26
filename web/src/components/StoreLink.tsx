import { IconExternal, IconStore } from './icons';

/** "ver loja" abrindo o link da loja em nova aba. */
export function StoreLink({ url, className = '' }: { url: string; className?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-moss hover:text-evergreen inline-flex items-center gap-1 font-semibold underline-offset-4 transition-colors hover:underline ${className}`}
    >
      <IconExternal className="size-3.5 shrink-0" />
      ver loja
      <span className="sr-only">(abre em nova aba)</span>
    </a>
  );
}

/** Nome da loja física (compra presencial), com ícone de loja. */
export function StoreName({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`text-moss inline-flex min-w-0 items-center gap-1 ${className}`}>
      <IconStore className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only">Loja física: </span>
      <span className="truncate">{name}</span>
    </span>
  );
}
