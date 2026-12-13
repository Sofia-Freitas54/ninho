type Props = { value: number; max?: number; label: string; className?: string };

/** Barra de progresso: trilho lima, preenchimento leaf. */
export function ProgressBar({ value, max = 100, label, className = '' }: Props) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={`bg-lime h-2.5 overflow-hidden rounded-full ${className}`}
    >
      <div
        className="bg-leaf h-full rounded-full transition-[width] duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
