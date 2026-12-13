import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { session } from '../api/client';
import { passwordRules } from '../lib/password';
import { json, mockApi, renderApp, TOKENS, USER } from '../test/utils';

const PROVISORIA = 'Kp7mQ2xr9Hta';

describe('regras da senha', () => {
  it('seguem as mesmas regras da API', () => {
    const ok = (senha: string, anterior?: string) =>
      passwordRules(senha, anterior).every((r) => r.ok);

    expect(ok('casaNova2027')).toBe(true);
    expect(ok('curta1')).toBe(false);
    expect(ok('semnumeros')).toBe(false);
    expect(ok('12345678')).toBe(false);
    expect(ok(PROVISORIA, PROVISORIA)).toBe(false);
  });
});

describe('Criar senha (primeiro acesso)', () => {
  function logado() {
    session.setTokens(TOKENS);
  }

  it('marca as regras ao vivo enquanto digita', async () => {
    logado();
    mockApi({ 'GET /auth/me': () => json({ ...USER, must_change_password: true }) });
    renderApp('/criar-senha');

    const regras = await screen.findByRole('list', { name: 'Regras da senha' });
    expect(within(regras).getAllByText('(falta)')).toHaveLength(3);

    await userEvent.type(screen.getByLabelText('Senha nova'), 'casa');
    expect(within(regras).getAllByText('(ok)')).toHaveLength(1); // só "uma letra"

    await userEvent.type(screen.getByLabelText('Senha nova'), 'Nova2027');
    expect(within(regras).queryAllByText('(falta)')).toHaveLength(0);
  });

  it('troca a senha e libera o início', async () => {
    logado();
    let trocou = false;
    const { calls } = mockApi({
      'GET /auth/me': () => json({ ...USER, must_change_password: !trocou }),
      'POST /auth/change-password': () => {
        trocou = true;
        return json({ ...TOKENS, access_token: 'access-2', must_change_password: false });
      },
    });
    const { router } = renderApp('/criar-senha');

    await userEvent.type(await screen.findByLabelText('Senha provisória'), PROVISORIA);
    await userEvent.type(screen.getByLabelText('Senha nova'), 'casaNova2027');
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'casaNova2027');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(calls.find((c) => c.key === 'POST /auth/change-password')?.body).toEqual({
      current_password: PROVISORIA,
      new_password: 'casaNova2027',
    });
    expect(session.getAccessToken()).toBe('access-2');
  });

  it('não deixa enviar senha fraca, diferente da repetição ou igual à provisória', async () => {
    logado();
    const { calls } = mockApi({
      'GET /auth/me': () => json({ ...USER, must_change_password: true }),
    });
    renderApp('/criar-senha');

    await userEvent.type(await screen.findByLabelText('Senha provisória'), PROVISORIA);
    await userEvent.type(screen.getByLabelText('Senha nova'), 'fraca');
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'outra');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    expect(await screen.findByText('A senha ainda não segue as regras.')).toBeInTheDocument();
    expect(screen.getByText('As senhas não são iguais.')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Senha nova'));
    await userEvent.type(screen.getByLabelText('Senha nova'), PROVISORIA);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));
    expect(
      await screen.findByText('A senha nova precisa ser diferente da atual.'),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /auth/change-password')).toBe(false);
  });

  it('vindo do login, não pede a provisória de novo', async () => {
    let trocou = false;
    mockApi({
      'POST /auth/login': () => json({ ...TOKENS, must_change_password: true }),
      'GET /auth/me': () => json({ ...USER, must_change_password: !trocou }),
      'POST /auth/change-password': () => {
        trocou = true;
        return json(TOKENS);
      },
    });
    const { router } = renderApp('/entrar');

    await userEvent.type(await screen.findByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), PROVISORIA);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await screen.findByRole('heading', { name: 'Crie sua senha' });
    expect(screen.queryByLabelText('Senha provisória')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Senha nova'), 'casaNova2027');
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'casaNova2027');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});

describe('Esqueci e redefinir senha', () => {
  it('pede o link por e-mail', async () => {
    const { calls } = mockApi({ 'POST /auth/forgot-password': () => json({ message: 'ok' }, 202) });
    renderApp('/esqueci-senha');

    await userEvent.type(await screen.findByLabelText('E-mail'), 'Ana@Exemplo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar link' }));

    expect(await screen.findByText(/vale por 1 hora/)).toBeInTheDocument();
    expect(calls[0].body).toEqual({ email: 'ana@exemplo.com' });
  });

  it('cria a senha nova pelo link e volta para entrar', async () => {
    const { calls } = mockApi({ 'POST /auth/reset-password': () => json({ message: 'ok' }) });
    const { router } = renderApp('/redefinir-senha?token=tok123456789');

    await userEvent.type(await screen.findByLabelText('Senha nova'), 'outraCasa2028');
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'outraCasa2028');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(screen.getByText('Senha nova criada. Agora é só entrar.')).toBeInTheDocument();
    expect(calls[0].body).toEqual({ token: 'tok123456789', new_password: 'outraCasa2028' });
  });

  it('link vencido oferece pedir outro', async () => {
    mockApi({
      'POST /auth/reset-password': () =>
        json({ detail: { code: 'token_expired', message: 'x' } }, 400),
    });
    const { router } = renderApp('/redefinir-senha?token=tok123456789');

    await userEvent.type(await screen.findByLabelText('Senha nova'), 'outraCasa2028');
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'outraCasa2028');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    expect(await screen.findByText('Este link expirou. Peça um novo.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pedir um link novo' }));
    expect(router.state.location.pathname).toBe('/esqueci-senha');
  });

  it('sem token mostra link inválido', async () => {
    renderApp('/redefinir-senha');

    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
  });
});
