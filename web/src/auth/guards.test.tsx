import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { session } from '../api/client';
import { json, mockApi, renderApp, TOKENS, USER } from '../test/utils';

describe('guarda de rotas', () => {
  it('sem sessão, o início manda para /entrar', async () => {
    const { router } = renderApp('/');

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
  });

  it('logado, mostra o início com o nome', async () => {
    session.setTokens(TOKENS);
    mockApi({ 'GET /auth/me': () => json(USER) });

    renderApp('/');

    expect(await screen.findByText('Olá, Ana!')).toBeInTheDocument();
  });

  it('com senha provisória, qualquer tela leva para /criar-senha', async () => {
    session.setTokens(TOKENS);
    mockApi({ 'GET /auth/me': () => json({ ...USER, must_change_password: true }) });

    const { router } = renderApp('/');

    await waitFor(() => expect(router.state.location.pathname).toBe('/criar-senha'));
  });

  it('logado, as telas de entrada voltam para o início', async () => {
    session.setTokens(TOKENS);
    mockApi({ 'GET /auth/me': () => json(USER) });

    const { router } = renderApp('/entrar');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('sessão expirada (refresh recusado) volta para /entrar', async () => {
    localStorage.setItem('ninho.refreshToken', 'velho');
    mockApi({
      'POST /auth/refresh': () => json({ detail: { code: 'invalid_refresh_token' } }, 401),
    });

    const { router } = renderApp('/');

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(session.hasSession()).toBe(false);
  });
});
