import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { session } from '../api/client';
import { ITEM, json, mockApi, renderApp, ROOM, TOKENS, USER } from '../test/utils';

const ROOMS = [
  { ...ROOM, id: 'r1', name: 'Cozinha', item_count: 2, purchased_count: 1 },
  { ...ROOM, id: 'r2', name: 'Quarto', position: 1, item_count: 1 },
];
const ITEMS = [
  { ...ITEM, id: 'i1', name: 'Jogo de panelas', priority: 'alta', store_url: 'https://loja.com/p' },
  {
    ...ITEM,
    id: 'i2',
    name: 'Talheres',
    estimated_price: '100.00',
    purchased: true,
    paid_price: '89.90',
    purchased_at: '2027-01-05',
  },
  {
    ...ITEM,
    id: 'i3',
    room_id: 'r2',
    name: 'Lençol',
    estimated_price: '50.00',
    quantity: 2,
    store_name: 'Armarinho da esquina',
  },
];

function logado(extra: Record<string, () => Response> = {}) {
  session.setTokens(TOKENS);
  return mockApi({
    'GET /auth/me': () => json(USER),
    'GET /rooms': () => json(ROOMS),
    'GET /items': () => json(ITEMS),
    ...extra,
  });
}

/** Cards do celular (a tabela do computador também está no DOM, escondida por CSS). */
const card = (name: string) => screen.getByRole('region', { name });

describe('lista de itens', () => {
  it('agrupa por cômodo e mostra o progresso', async () => {
    logado();
    renderApp('/');

    const cozinha = await screen.findByRole('region', { name: 'Cozinha' });
    expect(within(cozinha).getByText('1/2')).toBeInTheDocument();
    expect(within(cozinha).getByText('Jogo de panelas')).toBeInTheDocument();
    expect(within(cozinha).getByText('Alta')).toBeInTheDocument();
    expect(within(cozinha).getByRole('img', { name: 'Talheres: comprado' })).toBeInTheDocument();
    const loja = within(cozinha).getByRole('link', { name: /ver loja/ });
    expect(loja).toHaveAttribute('href', 'https://loja.com/p');
    expect(loja).toHaveAttribute('target', '_blank');
    expect(within(card('Quarto')).getByText(/2 ×/)).toBeInTheDocument();

    const progresso = screen.getByRole('region', { name: 'Progresso do enxoval' });
    expect(within(progresso).getByText('R$ 89,90')).toBeInTheDocument(); // gasto
    expect(within(progresso).getByText('R$ 659,90')).toBeInTheDocument(); // 459,90 + 100 + 2×50
    expect(within(progresso).getByText('1 de 3 itens prontos')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '33');

    expect(within(card('Quarto')).getByText('Armarinho da esquina')).toBeInTheDocument();
    // tabela do computador
    const tabela = screen.getByRole('table');
    expect(within(tabela).getAllByRole('row')).toHaveLength(4);
  });

  it('filtra pendentes e comprados', async () => {
    logado();
    renderApp('/');
    const cozinha = await screen.findByRole('region', { name: 'Cozinha' });

    await userEvent.click(screen.getByRole('button', { name: 'Comprados' }));
    expect(within(cozinha).queryByText('Jogo de panelas')).not.toBeInTheDocument();
    expect(within(cozinha).getByText('Talheres')).toBeInTheDocument();
    expect(within(card('Quarto')).getByText('Nenhum item aqui.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Pendentes' }));
    expect(within(cozinha).queryByText('Talheres')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pendentes' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('itens que já temos contam como prontos e têm filtro próprio', async () => {
    const sofa = { ...ITEM, id: 'i4', room_id: 'r2', name: 'Sofá', already_owned: true };
    logado({
      'GET /items': () => json([...ITEMS, sofa]),
      'GET /rooms': () => json([ROOMS[0], { ...ROOMS[1], item_count: 2, owned_count: 1 }]),
    });
    renderApp('/');
    const quarto = await screen.findByRole('region', { name: 'Quarto' });
    expect(within(quarto).getByRole('img', { name: 'Sofá: já temos' })).toBeInTheDocument();
    expect(within(quarto).getByText('1/2')).toBeInTheDocument();
    const progresso = screen.getByRole('region', { name: 'Progresso do enxoval' });
    expect(within(progresso).getByText('2 de 4 itens prontos · 1 já tínhamos')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Já temos' }));
    expect(within(quarto).getByText('Sofá')).toBeInTheDocument();
    expect(within(quarto).queryByText('Lençol')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Pendentes' }));
    expect(within(quarto).queryByText('Sofá')).not.toBeInTheDocument();
  });

  it('filtra por cômodo pela barra lateral', async () => {
    logado();
    renderApp('/?comodo=r2');
    expect(await screen.findByRole('region', { name: 'Quarto' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Cozinha' })).not.toBeInTheDocument();
  });

  it('conta sem itens mostra como começar', async () => {
    logado({ 'GET /items': () => json([]) });
    renderApp('/');
    expect(await screen.findByText('Seu enxoval ainda está vazio')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Adicionar o primeiro item' })).toHaveAttribute(
      'href',
      '/itens/novo',
    );
  });
});

describe('pop-up de item', () => {
  it('cria um item e fecha', async () => {
    const { calls } = logado({
      'POST /items': () => json({ ...ITEM, id: 'novo' }, 201),
    });
    const { router } = renderApp('/itens/novo?comodo=r2');

    const dialog = await screen.findByRole('dialog', { name: 'Novo item' });
    await waitFor(() => expect(within(dialog).getByLabelText('Cômodo')).toHaveValue('r2'));
    await userEvent.type(within(dialog).getByLabelText('Nome do item'), 'Edredom');
    await userEvent.type(within(dialog).getByLabelText('Valor estimado (R$)'), '1.299,90');
    await userEvent.click(within(dialog).getByLabelText('Alta'));
    await userEvent.type(within(dialog).getByLabelText('Link da loja'), 'https://loja.com/edredom');
    await userEvent.type(
      within(dialog).getByLabelText('Loja física (compra presencial)'),
      'Loja do centro',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adicionar item' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(calls.find((c) => c.key === 'POST /items')?.body).toEqual({
      name: 'Edredom',
      room_id: 'r2',
      estimated_price: '1299.90',
      quantity: 1,
      planned_date: null,
      store_url: 'https://loja.com/edredom',
      store_name: 'Loja do centro',
      priority: 'alta',
      notes: null,
      already_owned: false,
      purchased: false,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('“Jogo de panelas” adicionado.')).toBeInTheDocument();
  });

  it('"já temos" esconde os campos de compra', async () => {
    const { calls } = logado({
      'POST /items': () => json({ ...ITEM, id: 'novo', name: 'Sofá', already_owned: true }, 201),
    });
    renderApp('/itens/novo');
    const dialog = await screen.findByRole('dialog', { name: 'Novo item' });
    await userEvent.type(await within(dialog).findByLabelText('Nome do item'), 'Sofá');
    await userEvent.click(within(dialog).getByRole('switch', { name: /Já temos este item/ }));
    expect(within(dialog).queryByLabelText('Valor estimado (R$)')).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Link da loja')).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adicionar item' }));

    await waitFor(() =>
      expect(calls.find((c) => c.key === 'POST /items')?.body).toMatchObject({
        name: 'Sofá',
        already_owned: true,
        purchased: false,
        estimated_price: null,
      }),
    );
  });

  it('erro ao salvar aparece no aviso', async () => {
    logado({
      'POST /items': () =>
        json({ detail: { code: 'room_not_found', message: 'Cômodo não encontrado.' } }, 404),
    });
    renderApp('/itens/novo');
    const dialog = await screen.findByRole('dialog', { name: 'Novo item' });
    await userEvent.type(await within(dialog).findByLabelText('Nome do item'), 'Edredom');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adicionar item' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Cômodo não encontrado.');
    expect(screen.getByRole('dialog')).toBeInTheDocument(); // continua aberto para corrigir
  });

  it('mostra os erros sem enviar', async () => {
    const { calls } = logado();
    renderApp('/itens/novo');
    const dialog = await screen.findByRole('dialog', { name: 'Novo item' });
    await userEvent.type(await within(dialog).findByLabelText('Valor estimado (R$)'), 'caro');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adicionar item' }));

    expect(await within(dialog).findByText('Dê um nome para o item.')).toBeInTheDocument();
    expect(within(dialog).getByText('Use um valor como 459,90.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /items')).toBe(false);
  });

  it('edita um item com os dados preenchidos', async () => {
    const { calls } = logado({
      'GET /items/i3': () => json(ITEMS[2]),
      'PATCH /items/i3': () => json(ITEMS[2]),
    });
    const { router } = renderApp('/itens/i3');

    const dialog = await screen.findByRole('dialog', { name: 'Editar item' });
    const nome = await within(dialog).findByDisplayValue('Lençol');
    expect(within(dialog).getByLabelText('Valor estimado (R$)')).toHaveValue('50,00');
    expect(within(dialog).getByLabelText('Quantidade')).toHaveValue(2);
    await userEvent.clear(nome);
    await userEvent.type(nome, 'Jogo de lençol');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText('“Lençol” atualizado.')).toBeInTheDocument();
    const body = calls.find((c) => c.key === 'PATCH /items/i3')?.body as Record<string, unknown>;
    expect(body.name).toBe('Jogo de lençol');
    expect(body).not.toHaveProperty('purchased'); // editar não desmarca comprado
  });

  it('fecha no Esc, no X e no clique fora', async () => {
    logado();
    const { router } = renderApp('/itens/novo');

    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));

    await router.navigate('/itens/novo');
    await userEvent.click(await screen.findByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));

    await router.navigate('/itens/novo');
    await userEvent.click(await screen.findByTestId('dialog-backdrop'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});
