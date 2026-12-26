import type { HTMLAttributes, ReactNode } from 'react';

type Props = HTMLAttributes<HTMLElement> & {
  as?: 'section' | 'div' | 'article';
  padding?: 'none' | 'md' | 'lg';
  children: ReactNode;
};

const PADDING = { none: '', md: 'p-4', lg: 'p-5 lg:p-6' };

/** Superfície branca com raio 20 sobre o fundo bege. */
export function Card({
  as: Tag = 'div',
  padding = 'lg',
  className = '',
  children,
  ...rest
}: Props) {
  return (
    <Tag className={`bg-surface rounded-[20px] ${PADDING[padding]} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
