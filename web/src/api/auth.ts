import { apiFetch, type TokenPair } from './client';

export type User = {
  id: string;
  name: string;
  email: string;
  email_confirmed: boolean;
  must_change_password: boolean;
  created_at: string;
};

type Message = { message: string };

const post = <T>(path: string, body: unknown, auth = false) =>
  apiFetch<T>(`/auth${path}`, { method: 'POST', body, auth });

export const authApi = {
  register: (data: { name: string; email: string }) => post<Message>('/register', data),
  confirmEmail: (token: string) => post<Message>('/confirm-email', { token }),
  resendConfirmation: (email: string) => post<Message>('/resend-confirmation', { email }),
  login: (data: { email: string; password: string }) => post<TokenPair>('/login', data),
  logout: (refreshToken: string) => post<void>('/logout', { refresh_token: refreshToken }),
  me: () => apiFetch<User>('/auth/me', { auth: true }),
  changePassword: (data: { current_password: string; new_password: string }) =>
    post<TokenPair>('/change-password', data, true),
  forgotPassword: (email: string) => post<Message>('/forgot-password', { email }),
  resetPassword: (data: { token: string; new_password: string }) =>
    post<Message>('/reset-password', data),
};
