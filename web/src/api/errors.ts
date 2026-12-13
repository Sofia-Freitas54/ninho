import { ApiError } from './client';

/** Texto em português para mostrar na tela, a partir do código de erro da API. */
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  temp_password_expired: 'Sua senha provisória expirou. Peça um novo e-mail de confirmação.',
  password_change_required: 'Crie uma senha nova antes de continuar.',
  not_authenticated: 'Entre na sua conta para continuar.',
  invalid_token: 'Sua sessão expirou. Entre de novo.',
  invalid_refresh_token: 'Sua sessão expirou. Entre de novo.',
  token_invalid: 'Este link não é válido.',
  token_used: 'Este link já foi usado.',
  token_expired: 'Este link expirou. Peça um novo.',
  invalid_current_password: 'A senha atual está incorreta.',
  validation_error: 'Confira os dados informados.',
  email_already_registered: 'Já existe uma conta com este e-mail.',
};

export function retryText(seconds: number): string {
  if (seconds < 60) return `${seconds} segundo${seconds === 1 ? '' : 's'}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minuto${minutes === 1 ? '' : 's'}`;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'too_many_requests') {
      return error.retryAfter
        ? `Muitas tentativas. Tente de novo em ${retryText(error.retryAfter)}.`
        : 'Muitas tentativas. Espere um pouco e tente de novo.';
    }
    if (error.code === 'weak_password') return error.problems.join(' ') || error.message;
    if (MESSAGES[error.code]) return MESSAGES[error.code];
    if (error.status >= 500)
      return 'O Ninho está com um problema agora. Tente de novo daqui a pouco.';
    return error.message;
  }
  if (error instanceof TypeError) return 'Sem conexão com o Ninho. Confira sua internet.';
  return 'Algo deu errado. Tente de novo.';
}
