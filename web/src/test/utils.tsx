import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { routes } from '../router';

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/** Respostas padrão das telas do enxoval (conta sem itens), que cada teste pode trocar. */
const DEFAULTS: Record<string, Handler> = {
  'GET /rooms': () => json([]),
  'GET /items': () => json([]),
};

/** Troca o fetch global por respostas de mentira, por rota ("POST /auth/login"). */
export function mockApi(overrides: Record<string, Handler>) {
  const handlers = { ...DEFAULTS, ...overrides };
  const calls: { key: string; body: unknown; headers: Record<string, string> }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input).replace('/api/v1', '');
    const path = url.split('?')[0];
    const key = `${init.method ?? 'GET'} ${path}`;
    calls.push({
      key,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: (init.headers ?? {}) as Record<string, string>,
    });
    const handler = handlers[key];
    if (!handler) throw new Error(`Rota sem mock: ${key}`);
    return handler(url, init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

export function renderApp(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}

export const USER = {
  id: '1',
  name: 'Ana Souza',
  email: 'ana@exemplo.com',
  email_confirmed: true,
  must_change_password: false,
  created_at: '2026-12-12T00:00:00Z',
};

export const TOKENS = {
  access_token: 'access-1',
  refresh_token: 'refresh-1',
  token_type: 'bearer',
  expires_in: 900,
  must_change_password: false,
};

export const ROOM = {
  id: 'r1',
  name: 'Cozinha',
  position: 0,
  item_count: 0,
  purchased_count: 0,
  owned_count: 0,
  icon: null,
  created_at: '2026-12-12T00:00:00Z',
  updated_at: '2026-12-12T00:00:00Z',
};

export const ITEM = {
  id: 'i1',
  room_id: 'r1',
  name: 'Jogo de panelas',
  quantity: 1,
  estimated_price: '459.90',
  paid_price: null,
  store_url: null,
  priority: 'media' as const,
  purchased: false,
  purchased_at: null,
  already_owned: false,
  store_name: null,
  planned_date: null,
  notes: null,
  position: 0,
  created_at: '2026-12-12T00:00:00Z',
  updated_at: '2026-12-12T00:00:00Z',
};
