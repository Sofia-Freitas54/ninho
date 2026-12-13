type Props = { size?: number; className?: string };

/** Símbolo do Ninho: casinha em traço lima dentro de um quadrado evergreen. */
export function Logo({ size = 56, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      role="img"
      aria-label="Ninho"
      className={className}
    >
      <rect width="56" height="56" rx="18" fill="#1F3B2E" />
      <path
        d="M16 27.5 28 17l12 10.5V39a2 2 0 0 1-2 2h-6.5v-8h-7v8H18a2 2 0 0 1-2-2V27.5Z"
        fill="none"
        stroke="#C7D5A6"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
