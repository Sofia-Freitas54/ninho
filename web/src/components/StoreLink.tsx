import { IconExternal } from './icons';

/** "ver loja" abrindo o link da loja em nova aba. */
export function StoreLink({ url, className = '' }: { url: string; className?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-moss inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline ${className}`}
    >
      ver loja
      <IconExternal className="size-3.5" />
      <span className="sr-only">(abre em nova aba)</span>
    </a>
  );
}
