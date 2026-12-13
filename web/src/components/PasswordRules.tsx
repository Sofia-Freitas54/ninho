import type { PasswordRule } from '../lib/password';

/** Lista das regras da senha, marcando ✓ ao vivo enquanto a pessoa digita. */
export function PasswordRules({ rules }: { rules: PasswordRule[] }) {
  return (
    <ul aria-label="Regras da senha" className="flex flex-col gap-1.5 text-sm">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={`flex items-center gap-2 transition-colors duration-150 ${
            rule.ok ? 'text-evergreen' : 'text-moss'
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex size-5 items-center justify-center rounded-full text-xs font-bold transition-colors duration-150 ${
              rule.ok ? 'bg-leaf text-white' : 'border-sage border-[1.5px]'
            }`}
          >
            {rule.ok ? '✓' : ''}
          </span>
          <span>{rule.label}</span>
          <span className="sr-only">{rule.ok ? '(ok)' : '(falta)'}</span>
        </li>
      ))}
    </ul>
  );
}
