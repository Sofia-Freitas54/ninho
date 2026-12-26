type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Grupo de botões em pílula (ex.: Todos / Pendentes / Comprados). */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-surface flex w-full rounded-full p-1 sm:w-auto"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`h-9 flex-1 rounded-full px-2 text-sm font-semibold whitespace-nowrap transition-[background-color,color,transform] duration-200 active:scale-95 sm:flex-none sm:px-4 ${
            value === option.value ? 'bg-lime text-evergreen' : 'text-moss hover:text-evergreen'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
