import { IconCheck } from './icons';

/** Caixinha de comprado (28 px). Por enquanto só mostra; marcar chega na Sprint 5. */
export function ItemCheckbox({ checked, name }: { checked: boolean; name: string }) {
  return (
    <span
      role="img"
      aria-label={checked ? `${name}: comprado` : `${name}: pendente`}
      className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] ${
        checked ? 'bg-leaf border-leaf text-white' : 'border-sage bg-surface'
      }`}
    >
      {checked && <IconCheck className="size-4" />}
    </span>
  );
}
