import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { session } from '../api/client';
import { json, mockApi, renderApp, ROOM, TOKENS, USER } from '../test/utils';

describe('layout do enxoval', () => {
  it('mostra a navegação, o botão de novo item e os cômodos com contagem', async () => {
    session.setTokens(TOKENS);
    mockApi({
      'GET /auth/me': () => json(USER),
      'GET /rooms': () =>
        json([
          { ...ROOM, id: 'r1', name: 'Cozinha', item_count: 3 },
          { ...ROOM, id: 'r2', name: 'Sala', position: 1 },
        ]),
    });
    const { router } = renderApp('/');

    const navs = await screen.findAllByRole('navigation', { name: 'Navegação principal' });
    expect(navs).toHaveLength(2); // barra inferior (celular) e lateral (computador)
    const itens = within(navs[0]).getByRole('link', { name: 'Itens' });
    expect(itens).toHaveAttribute('aria-current', 'page');

    const comodos = await screen.findByRole('region', { name: 'Cômodos' });
    expect(await within(comodos).findByText('Cozinha')).toBeInTheDocument();
    expect(within(comodos).getByText('3')).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole('link', { name: 'Novo item' })[0]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/itens/novo'));
  });
});
