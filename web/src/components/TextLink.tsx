import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

export function TextLink({
  children,
  className = '',
  ...rest
}: LinkProps & { children: ReactNode }) {
  return (
    <Link
      className={`text-moss font-semibold underline-offset-4 hover:underline ${className}`}
      {...rest}
    >
      {children}
    </Link>
  );
}
