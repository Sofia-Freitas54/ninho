import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { session } from '../api/client';
import { json, mockApi, renderApp, TOKENS, USER } from '../test/utils';

describe('Cadastro', () => {
  it('valida os campos antes de enviar', async () => {
    const { calls } = mockApi({});
    renderApp('/cadastro');

    await userEvent.click(await screen.findByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('Informe seu nome.')).toBeInTheDocument();
    expect(screen.getByText('Informe seu e-mail.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('E-mail'), 'nao-e-email');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('cria a conta e mostra a tela de conferir o e-mail', async () => {
    const { calls } = mockApi({ 'POST /auth/register': () => json({ message: 'ok' }, 202) });
    const { router } = renderApp('/cadastro');

    await userEvent.type(await screen.findByLabelText('Nome'), '  Ana Souza ');
    await userEvent.type(screen.getByLabelText('E-mail'), 'Ana@Exemplo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/confirme-seu-email'));
    expect(calls[0].body).toEqual({ name: 'Ana Souza', email: 'ana@exemplo.com' });
    expect(await screen.findByText('ana@exemplo.com')).toBeInTheDocument();
  });

  it('mostra o tempo de espera quando passa do limite', async () => {
    mockApi({
      'POST /auth/register': () =>
        json({ detail: { code: 'too_many_requests', message: 'x', retry_after: 30 } }, 429),
    });
    renderApp('/cadastro');

    await userEvent.type(await screen.findByLabelText('Nome'), 'Ana');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Muitas tentativas. Tente de novo em 30 segundos.',
    );
  });
});

describe('Confirmar e-mail', () => {
  it('confirma pelo token do link', async () => {
    const { calls } = mockApi({ 'POST /auth/confirm-email': () => json({ message: 'ok' }) });
    renderApp('/confirmar-email?token=abc123456789');

    expect(await screen.findByRole('heading', { name: 'E-mail confirmado' })).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /auth/confirm-email')).toHaveLength(1);
    expect(calls[0].body).toEqual({ token: 'abc123456789' });
  });

  it('link vencido oferece reenviar', async () => {
    mockApi({
      'POST /auth/confirm-email': () =>
        json({ detail: { code: 'token_expired', message: 'x' } }, 400),
      'POST /auth/resend-confirmation': () => json({ message: 'ok' }, 202),
    });
    renderApp('/confirmar-email?token=abc123456789');

    expect(await screen.findByText(/Este link expirou/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Reenviar e-mail de confirmação' }));
    expect(await screen.findByText(/Pronto!/)).toBeInTheDocument();
  });

  it('link já usado manda entrar', async () => {
    mockApi({
      'POST /auth/confirm-email': () => json({ detail: { code: 'token_used', message: 'x' } }, 400),
    });
    renderApp('/confirmar-email?token=abc123456789');

    expect(await screen.findByRole('heading', { name: 'Link já usado' })).toBeInTheDocument();
  });
});

describe('Entrar', () => {
  async function entrar(email: string, senha: string) {
    await userEvent.type(await screen.findByLabelText('E-mail'), email);
    await userEvent.type(screen.getByLabelText('Senha'), senha);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  }

  it('com a senha provisória vai para criar a senha nova', async () => {
    mockApi({
      'POST /auth/login': () => json({ ...TOKENS, must_change_password: true }),
      'GET /auth/me': () => json({ ...USER, must_change_password: true }),
    });
    const { router } = renderApp('/entrar');

    await entrar('ana@exemplo.com', 'Kp7mQ2xr9Hta');

    await waitFor(() => expect(router.state.location.pathname).toBe('/criar-senha'));
    expect(session.getRefreshToken()).toBe('refresh-1');
  });

  it('com a senha definitiva vai para o início', async () => {
    mockApi({
      'POST /auth/login': () => json(TOKENS),
      'GET /auth/me': () => json(USER),
    });
    const { router } = renderApp('/entrar');

    await entrar('ana@exemplo.com', 'casaNova2027');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText('Olá, Ana!')).toBeInTheDocument();
  });

  it('senha errada mostra a mensagem em português', async () => {
    mockApi({
      'POST /auth/login': () =>
        json({ detail: { code: 'invalid_credentials', message: 'x' } }, 401),
    });
    renderApp('/entrar');

    await entrar('ana@exemplo.com', 'errada');

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('e-mail não confirmado oferece reenviar a confirmação', async () => {
    const { calls } = mockApi({
      'POST /auth/login': () =>
        json({ detail: { code: 'email_not_confirmed', message: 'x' } }, 403),
      'POST /auth/resend-confirmation': () => json({ message: 'ok' }, 202),
    });
    renderApp('/entrar');

    await entrar('Ana@Exemplo.com', 'Kp7mQ2xr9Hta');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Reenviar e-mail de confirmação' }),
    );

    expect(await screen.findByText(/Pronto!/)).toBeInTheDocument();
    expect(calls.at(-1)?.body).toEqual({ email: 'ana@exemplo.com' });
  });
});

describe('Cadastro com e-mail que já tem conta', () => {
  function jaExiste() {
    return mockApi({
      'POST /auth/register': () =>
        json(
          {
            detail: {
              code: 'email_already_registered',
              message: 'Já existe uma conta com este e-mail.',
            },
          },
          409,
        ),
    });
  }

  async function cadastrar() {
    await userEvent.type(await screen.findByLabelText('Nome'), 'Ana');
    await userEvent.type(screen.getByLabelText('E-mail'), 'Ana@Exemplo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
  }

  it('mostra o aviso e leva para recuperar a senha com o e-mail preenchido', async () => {
    jaExiste();
    const { router } = renderApp('/cadastro');
    await cadastrar();

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('Já existe uma conta com este e-mail.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await userEvent.click(within(toast).getByRole('button', { name: 'Recuperar senha' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/esqueci-senha'));
    expect(await screen.findByLabelText('E-mail')).toHaveValue('ana@exemplo.com');
  });

  it('vai sozinho depois de 4 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      jaExiste();
      const { router } = renderApp('/cadastro');
      await cadastrar();
      await screen.findByText(/Vamos te levar para recuperar a senha/);
      expect(router.state.location.pathname).toBe('/cadastro');

      await act(() => vi.advanceTimersByTimeAsync(4000));

      expect(router.state.location.pathname).toBe('/esqueci-senha');
    } finally {
      vi.useRealTimers();
    }
  });

  it('fechar o aviso cancela o redirecionamento', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      jaExiste();
      const { router } = renderApp('/cadastro');
      await cadastrar();
      await userEvent.click(await screen.findByRole('button', { name: 'Fechar aviso' }));
      await act(() => vi.advanceTimersByTimeAsync(5000));
      expect(router.state.location.pathname).toBe('/cadastro');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Esqueci a senha', () => {
  it('aceita o e-mail pela URL', async () => {
    renderApp('/esqueci-senha?email=bia@exemplo.com');
    expect(await screen.findByLabelText('E-mail')).toHaveValue('bia@exemplo.com');
  });
});
