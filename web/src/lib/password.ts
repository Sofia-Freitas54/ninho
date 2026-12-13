import { z } from 'zod';

/** As mesmas regras da API (app/security/passwords.py). */
export type PasswordRule = { id: string; label: string; ok: boolean };

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export function passwordRules(password: string, previous?: string): PasswordRule[] {
  const rules: PasswordRule[] = [
    {
      id: 'tamanho',
      label: `${PASSWORD_MIN} caracteres ou mais`,
      ok: password.length >= PASSWORD_MIN,
    },
    { id: 'letra', label: 'Pelo menos uma letra', ok: /\p{L}/u.test(password) },
    { id: 'numero', label: 'Pelo menos um número', ok: /\d/.test(password) },
  ];
  if (previous) {
    rules.push({
      id: 'diferente',
      label: 'Diferente da senha provisória',
      ok: password.length > 0 && password !== previous,
    });
  }
  return rules;
}

const passwordField = z
  .string()
  .max(PASSWORD_MAX, `Use no máximo ${PASSWORD_MAX} caracteres.`)
  .refine((v) => passwordRules(v).every((r) => r.ok), 'A senha ainda não segue as regras.');

const confirmField = z.string().min(1, 'Repita a senha nova.');

const sameAsConfirm = {
  check: (v: { password: string; confirm: string }) => v.password === v.confirm,
  issue: { path: ['confirm'], message: 'As senhas não são iguais.' },
};

/** Senha nova + repetir (redefinir senha pelo link). */
export const newPasswordSchema = z
  .object({ password: passwordField, confirm: confirmField })
  .refine(sameAsConfirm.check, sameAsConfirm.issue);

/** Senha atual + senha nova + repetir (criar senha no primeiro acesso ou trocar). */
export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Informe a senha atual.'),
    password: passwordField,
    confirm: confirmField,
  })
  .refine((v) => v.password !== v.current, {
    path: ['password'],
    message: 'A senha nova precisa ser diferente da atual.',
  })
  .refine(sameAsConfirm.check, sameAsConfirm.issue);

export type NewPasswordForm = z.input<typeof newPasswordSchema>;
export type ChangePasswordForm = z.input<typeof changePasswordSchema>;

/**
 * Senha provisória digitada no login, guardada só em memória até a tela de criar senha
 * usá-la (assim a pessoa não precisa digitar de novo). Nunca vai para o storage.
 */
let pendingTempPassword: string | undefined;
export const tempPasswordMemory = {
  set: (value: string) => {
    pendingTempPassword = value;
  },
  get: () => pendingTempPassword,
  clear: () => {
    pendingTempPassword = undefined;
  },
};
