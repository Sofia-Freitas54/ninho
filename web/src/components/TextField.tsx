import { useId, useState, type InputHTMLAttributes, type Ref } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Campo com rótulo acima, caixa de 48 px e mensagem de erro abaixo. */
export function TextField({
  label,
  error,
  hint,
  type = 'text',
  ref,
  className = '',
  ...rest
}: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const describedBy = [error && `${id}-erro`, hint && `${id}-dica`].filter(Boolean).join(' ');

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-evergreen text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`bg-surface text-evergreen h-12 w-full rounded-xl border px-4 text-base transition-colors outline-none placeholder:text-[#7a8a7e] focus:border-2 ${
            error ? 'border-terracota focus:border-terracota' : 'border-sage focus:border-moss'
          } ${isPassword ? 'pr-20' : ''}`}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="text-moss absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-3 text-sm font-semibold"
            aria-label={visible ? 'Esconder senha' : 'Mostrar senha'}
          >
            {visible ? 'Esconder' : 'Mostrar'}
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={`${id}-dica`} className="text-moss text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-erro`} className="text-terracota text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
