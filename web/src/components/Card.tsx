import type { HTMLAttributes, ReactNode } from 'react';

type Props = HTMLAttributes<HTMLElement> & {
  as?: 'section' | 'div' | 'article';
  padding?: 'none' | 'md' | 'lg';
  /** Sobe um pouco e ganha sombra ao passar o mouse. */
  interactive?: boolean;
  children: ReactNode;
};

const PADDING = { none: '', md: 'p-4', lg: 'p-5 lg:p-6' };

const HOVER =
  'transition-[box-shadow,transform] duration-200 hover:shadow-[0_8px_24px_rgba(31,59,46,0.08)] motion-safe:hover:-translate-y-0.5';

/** Superfície branca com raio 20 sobre o fundo bege. */
export function Card({
  as: Tag = 'div',
  padding = 'lg',
  interactive = false,
  className = '',
  children,
  ...rest
}: Props) {
  return (
    <Tag
      className={`bg-surface rounded-[20px] ${PADDING[padding]} ${interactive ? HOVER : ''} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
