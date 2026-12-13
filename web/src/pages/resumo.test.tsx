import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { session } from '../api/client';
import { ITEM, json, mockApi, renderApp, ROOM, TOKENS, USER } from '../test/utils';

const totals = (extra = {}) => ({
  estimated: '0.00',
  spent: '0.00',
  remaining: '0.00',
  items: 0,
  missing: 0,
  without_price: 0,
  ...extra,
});

const SUMMARY = {
  total: totals({
    estimated: '385.00',
    spent: '60.00',
    remaining: '315.00',
    items: 5,
    missing: 3,
    without_price: 1,
  }),
  purchased: 1,
  owned: 1,
  by_room: [
    {
      room_id: 'r1',
      name: 'Cozinha',
      ...totals({ estimated: '100.00', spent: '60.00', remaining: '30.00', items: 3, missing: 2 }),
    },
    { room_id: 'r2', name: 'Banheiro', ...totals({ estimated: '285.00', remaining: '285.00' }) },
  ],
  by_priority: [
    { priority: 'alta', ...totals({ remaining: '30.00', missing: 1 }) },
    { priority: 'media', ...totals({ missing: 1, without_price: 1 }) },
    { priority: 'baixa', ...totals({ remaining: '285.00', missing: 1 }) },
  ],
};

describe('resumo de gastos', () => {
  it('mostra os totais e as abas por cômodo e por prioridade', async () => {
    session.setTokens(TOKENS);
    mockApi({ 'GET /auth/me': () => json(USER), 'GET /summary': () => json(SUMMARY) });
    renderApp('/resumo');

    const totais = await screen.findByRole('region', { name: 'Totais' });
    expect(within(totais).getByText('R$ 60,00')).toBeInTheDocument();
    expect(within(totais).getByText('R$ 315,00')).toBeInTheDocument();
    expect(within(totais).getByText('+ 1 item sem preço')).toBeInTheDocument();
    expect(
      within(totais).getByText(/2 de 5 itens prontos · 1 já tínhamos · 3 faltando/),
    ).toBeInTheDocument();

    const porComodo = screen.getByRole('table', { name: 'Resumo por cômodo' });
    const cozinha = within(porComodo).getByRole('row', { name: /Cozinha/ });
    expect(within(cozinha).getByText('R$ 100,00')).toBeInTheDocument();
    expect(within(porComodo).getByRole('row', { name: /Total/ })).toHaveTextContent('R$ 385,00');

    await userEvent.click(screen.getByRole('button', { name: 'Por prioridade' }));
    const porPrioridade = screen.getByRole('table', { name: 'Resumo por prioridade' });
    expect(within(porPrioridade).getByRole('row', { name: /Baixa/ })).toHaveTextContent(
      'R$ 285,00',
    );
    expect(screen.queryByRole('table', { name: 'Resumo por cômodo' })).not.toBeInTheDocument();
  });

  it('clicar na prioridade abre os itens dela', async () => {
    session.setTokens(TOKENS);
    mockApi({
      'GET /auth/me': () => json(USER),
      'GET /summary': () => json(SUMMARY),
      'GET /rooms': () => json([{ ...ROOM, id: 'r1', name: 'Cozinha' }]),
      'GET /items': () =>
        json([
          {
            ...ITEM,
            id: 'a',
            room_id: 'r1',
            name: 'Copo',
            priority: 'alta',
            estimated_price: '5.00',
            quantity: 6,
          },
          { ...ITEM, id: 'b', room_id: 'r1', name: 'Peneira', priority: 'media' },
          {
            ...ITEM,
            id: 'c',
            room_id: 'r1',
            name: 'Talheres',
            priority: 'alta',
            purchased: true,
            paid_price: '60.00',
          },
        ]),
    });
    renderApp('/resumo?aba=prioridades');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Ver itens de prioridade alta' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Prioridade alta' });
    const nomes = within(dialog)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(nomes[0]).toMatch(/Copo/); // pendente primeiro
    expect(nomes[1]).toMatch(/Talheres/);
    expect(within(dialog).getByText('R$ 30,00')).toBeInTheDocument();
    expect(within(dialog).getByText('Pago R$ 60,00')).toBeInTheDocument();
    expect(within(dialog).queryByText('Peneira')).not.toBeInTheDocument();
    expect(within(dialog).getByText('2 itens · 1 faltando')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('item sem preço ganha destaque', async () => {
    session.setTokens(TOKENS);
    mockApi({
      'GET /auth/me': () => json(USER),
      'GET /summary': () => json(SUMMARY),
      'GET /items': () =>
        json([{ ...ITEM, id: 'b', name: 'Peneira', priority: 'media', estimated_price: null }]),
    });
    renderApp('/resumo?aba=prioridades');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Ver itens de prioridade média' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Prioridade média' });
    expect(within(dialog).getByText('Sem preço')).toBeInTheDocument();
  });
});
