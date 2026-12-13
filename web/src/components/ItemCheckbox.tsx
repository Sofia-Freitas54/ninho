import { IconCheck } from './icons';

type Props = { checked: boolean; owned?: boolean; name: string };

/**
 * Caixinha do item (28 px): pendente (vazia), comprado (Leaf com check) ou já temos
 * (Sage com check). Por enquanto só mostra; marcar chega na Sprint 5.
 */
export function ItemCheckbox({ checked, owned = false, name }: Props) {
  const label = owned ? 'já temos' : checked ? 'comprado' : 'pendente';
  return (
    <span
      role="img"
      aria-label={`${name}: ${label}`}
      className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] ${
        owned
          ? 'bg-sage border-sage text-white'
          : checked
            ? 'bg-leaf border-leaf text-white'
            : 'border-sage bg-surface'
      }`}
    >
      {(checked || owned) && <IconCheck className="size-4" />}
    </span>
  );
}
