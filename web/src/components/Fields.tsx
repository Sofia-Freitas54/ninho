import {
  useId,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

/** Rótulo + controle + erro, no mesmo padrão do TextField. */
function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-evergreen text-sm font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-erro`} className="text-terracota text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

const control = (error?: string) =>
  `bg-surface text-evergreen w-full rounded-xl border text-base outline-none focus:border-2 ${
    error ? 'border-terracota' : 'border-sage focus:border-moss'
  }`;

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
  ref?: Ref<HTMLSelectElement>;
};

export function SelectField({ label, error, children, ...rest }: SelectProps) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-erro` : undefined}
        className={`h-12 px-3 ${control(error)}`}
        {...rest}
      >
        {children}
      </select>
    </Field>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  ref?: Ref<HTMLTextAreaElement>;
};

export function TextAreaField({ label, error, rows = 3, ...rest }: TextAreaProps) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-erro` : undefined}
        className={`px-4 py-3 ${control(error)}`}
        {...rest}
      />
    </Field>
  );
}

type PillOption<T extends string> = { value: T; label: string };

/** Escolha única em pílulas (ex.: prioridade). Usa rádios de verdade por baixo. */
export function PillRadioGroup<T extends string>({
  legend,
  options,
  value,
  inputProps,
}: {
  legend: string;
  options: PillOption<T>[];
  value: T | undefined;
  /** Props do register do react-hook-form (name, onChange, onBlur, ref). */
  inputProps: React.InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> };
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="flex gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={`has-focus-visible:outline-moss flex h-11 flex-1 cursor-pointer items-center justify-center rounded-full border-[1.5px] text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
              value === option.value
                ? 'border-moss bg-moss text-white'
                : 'border-sage text-evergreen hover:bg-lime/40'
            }`}
          >
            <input type="radio" value={option.value} className="sr-only" {...inputProps} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type SwitchProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Liga/desliga com rótulo e explicação (ex.: "Já temos este item"). Checkbox de verdade por baixo. */
export function SwitchField({ label, description, className = '', ...rest }: SwitchProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={`border-sage has-checked:border-leaf has-checked:bg-lime/30 has-focus-visible:outline-moss flex cursor-pointer items-center gap-4 rounded-2xl border-[1.5px] p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${className}`}
    >
      <span className="flex flex-1 flex-col">
        <span className="text-evergreen text-sm font-semibold">{label}</span>
        {description && <span className="text-moss text-sm">{description}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" className="peer sr-only" {...rest} />
      <span
        aria-hidden="true"
        className="bg-beige peer-checked:bg-leaf relative h-7 w-12 shrink-0 rounded-full transition-colors after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  );
}
