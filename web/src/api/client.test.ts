import { describe, expect, it, vi } from 'vitest';

import { json, mockApi, TOKENS } from '../test/utils';
import { authApi } from './auth';
import { ApiError, apiFetch, session } from './client';
import { errorMessage } from './errors';

describe('cliente da API', () => {
  it('manda o token de acesso nas rotas protegidas', async () => {
    session.setTokens(TOKENS);
    const { calls } = mockApi({ 'GET /auth/me': () => json({ name: 'Ana' }) });

    await authApi.me();

    expect(calls[0].headers.Authorization).toBe('Bearer access-1');
  });

  it('guarda o refresh no localStorage e o access só em memória', () => {
    session.setTokens(TOKENS);

    expect(localStorage.getItem('ninho.refreshToken')).toBe('refresh-1');
    expect(JSON.stringify(localStorage)).not.toContain('access-1');
  });

  it('no 401 renova os tokens uma vez e repete o pedido', async () => {
    session.setTokens(TOKENS);
    let me = 0;
    const { calls } = mockApi({
      'GET /auth/me': () =>
        ++me === 1
          ? json({ detail: { code: 'invalid_token', message: 'x' } }, 401)
          : json({ ok: 1 }),
      'POST /auth/refresh': () =>
        json({ ...TOKENS, access_token: 'access-2', refresh_token: 'refresh-2' }),
    });

    await expect(apiFetch('/auth/me', { auth: true })).resolves.toEqual({ ok: 1 });

    expect(calls.map((c) => c.key)).toEqual(['GET /auth/me', 'POST /auth/refresh', 'GET /auth/me']);
    expect(calls[1].body).toEqual({ refresh_token: 'refresh-1' });
    expect(calls[2].headers.Authorization).toBe('Bearer access-2');
    expect(session.getRefreshToken()).toBe('refresh-2');
  });

  it('vários 401 ao mesmo tempo fazem um refresh só', async () => {
    session.setTokens(TOKENS);
    const vistos = new Set<string>();
    const { calls } = mockApi({
      'GET /auth/me': (_url, init) => {
        const auth = (init.headers as Record<string, string>).Authorization;
        if (auth === 'Bearer access-1') return json({ detail: { code: 'invalid_token' } }, 401);
        vistos.add(auth);
        return json({ ok: 1 });
      },
      'POST /auth/refresh': async () => {
        await new Promise((r) => setTimeout(r, 10));
        return json({ ...TOKENS, access_token: 'access-2' });
      },
    });

    await Promise.all([1, 2, 3].map(() => apiFetch('/auth/me', { auth: true })));

    expect(calls.filter((c) => c.key === 'POST /auth/refresh')).toHaveLength(1);
    expect([...vistos]).toEqual(['Bearer access-2']);
  });

  it('se o refresh falhar, encerra a sessão e avisa', async () => {
    session.setTokens(TOKENS);
    const listener = vi.fn();
    session.subscribe(listener);
    mockApi({
      'GET /auth/me': () => json({ detail: { code: 'invalid_token', message: 'x' } }, 401),
      'POST /auth/refresh': () => json({ detail: { code: 'invalid_refresh_token' } }, 401),
    });

    await expect(apiFetch('/auth/me', { auth: true })).rejects.toMatchObject({ status: 401 });

    expect(session.hasSession()).toBe(false);
    expect(listener).toHaveBeenCalledWith('logged-out');
  });

  it('recarregou a página (só tem refresh): renova antes do primeiro pedido', async () => {
    localStorage.setItem('ninho.refreshToken', 'refresh-guardado');
    const { calls } = mockApi({
      'POST /auth/refresh': () => json(TOKENS),
      'GET /auth/me': () => json({ ok: 1 }),
    });

    await apiFetch('/auth/me', { auth: true });

    expect(calls.map((c) => c.key)).toEqual(['POST /auth/refresh', 'GET /auth/me']);
    expect(calls[1].headers.Authorization).toBe('Bearer access-1');
  });

  it('avisa quando a API pede a troca de senha', async () => {
    session.setTokens(TOKENS);
    const listener = vi.fn();
    session.subscribe(listener);
    mockApi({
      'GET /comodos': () =>
        json(
          { detail: { code: 'password_change_required', message: 'Crie uma senha nova.' } },
          403,
        ),
    });

    await expect(apiFetch('/comodos', { auth: true })).rejects.toBeInstanceOf(ApiError);
    expect(listener).toHaveBeenCalledWith('password-change-required');
    expect(session.hasSession()).toBe(true);
  });

  it('transforma os erros da API em ApiError com código', async () => {
    mockApi({
      'POST /auth/login': () =>
        json({ detail: { code: 'invalid_credentials', message: 'x' } }, 401),
      'POST /auth/register': () =>
        json({ detail: [{ msg: 'value is not a valid email address' }] }, 422),
      'POST /auth/forgot-password': () =>
        json({ detail: { code: 'too_many_requests', message: 'x', retry_after: 42 } }, 429, {
          'Retry-After': '42',
        }),
    });

    const login = await authApi.login({ email: 'a@b.com', password: 'x' }).catch((e) => e);
    expect(login).toMatchObject({ status: 401, code: 'invalid_credentials' });

    const register = await authApi.register({ name: 'A', email: 'x' }).catch((e) => e);
    expect(register).toMatchObject({ status: 422, code: 'validation_error' });

    const forgot = await authApi.forgotPassword('a@b.com').catch((e) => e);
    expect(forgot).toMatchObject({ code: 'too_many_requests', retryAfter: 42 });
  });
});

describe('mensagens de erro', () => {
  it('traduz os códigos da API', () => {
    expect(errorMessage(new ApiError(401, 'invalid_credentials', 'x'))).toBe(
      'E-mail ou senha incorretos.',
    );
    expect(errorMessage(new ApiError(400, 'token_expired', 'x'))).toBe(
      'Este link expirou. Peça um novo.',
    );
  });

  it('mostra quanto tempo esperar no 429', () => {
    expect(errorMessage(new ApiError(429, 'too_many_requests', 'x', { retryAfter: 42 }))).toBe(
      'Muitas tentativas. Tente de novo em 42 segundos.',
    );
    expect(errorMessage(new ApiError(429, 'too_many_requests', 'x', { retryAfter: 600 }))).toBe(
      'Muitas tentativas. Tente de novo em 10 minutos.',
    );
  });

  it('junta os problemas da senha fraca', () => {
    const error = new ApiError(400, 'weak_password', 'x', { problems: ['Curta.', 'Sem número.'] });
    expect(errorMessage(error)).toBe('Curta. Sem número.');
  });

  it('sem rede e erro do servidor', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toContain('Sem conexão');
    expect(errorMessage(new ApiError(500, 'unknown_error', 'x'))).toContain('problema');
  });
});
