import { z } from 'zod';

export const emailField = z
  .string()
  .trim()
  .min(1, 'Informe seu e-mail.')
  .max(254, 'E-mail muito longo.')
  .email('Informe um e-mail válido.')
  .transform((v) => v.toLowerCase());

export const nameField = z
  .string()
  .trim()
  .min(1, 'Informe seu nome.')
  .max(120, 'Use no máximo 120 caracteres.');

export const cadastroSchema = z.object({ name: nameField, email: emailField });
export type CadastroForm = z.input<typeof cadastroSchema>;

export const entrarSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Informe sua senha.'),
});
export type EntrarForm = z.input<typeof entrarSchema>;

export const emailSchema = z.object({ email: emailField });
export type EmailForm = z.input<typeof emailSchema>;
