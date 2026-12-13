import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'lg' | 'md' | 'sm';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-moss text-white hover:bg-[#33502f] hover:shadow-[0_6px_16px_rgba(60,90,58,0.25)] disabled:opacity-60 disabled:shadow-none',
  secondary:
    'bg-surface text-evergreen border-[1.5px] border-sage hover:bg-lime/40 disabled:opacity-60',
  danger: 'bg-terracota text-white hover:bg-[#8a3a27] disabled:opacity-60',
  ghost: 'text-moss hover:bg-background disabled:opacity-60',
};

const SIZES: Record<ButtonSize, string> = {
  lg: 'h-14 px-6 text-base',
  md: 'h-12 px-6 text-base',
  sm: 'h-9 px-4 text-sm',
};

/** Classes do botão (pílula). Também servem para links com cara de botão. */
function buttonClasses({
  variant = 'primary',
  size = 'lg',
  block = true,
  className = '',
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string } = {}) {
  return `focus-visible:outline-moss inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-[0.98] disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${
    block ? 'w-full' : ''
  } ${SIZES[size]} ${VARIANTS[variant]} ${className}`;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Ocupa a largura toda (padrão nos formulários). */
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({
  variant = 'primary',
  size = 'lg',
  block = true,
  loading = false,
  icon,
  disabled,
  children,
  className = '',
  type = 'button',
  ...rest
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, block, className })}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: ReactNode;
};

/** Link com cara de botão (ex.: "+ Novo item"). */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  block = false,
  icon,
  className = '',
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, block, className })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  size?: 'sm' | 'md';
};

/** Botão só com ícone (fechar, editar, mover). O `label` vira o nome para leitores de tela. */
export function IconButton({
  label,
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`text-moss hover:bg-background focus-visible:outline-moss inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-150 focus-visible:outline-2 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 ${
        size === 'md' ? 'size-10' : 'size-8'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}
