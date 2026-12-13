import { describe, expect, it } from 'vitest';

import { formToApi, itemFormSchema, parseMoney } from './item';

describe('valor em reais digitado', () => {
  it.each([
    ['459,90', '459.90'],
    ['1.234,56', '1234.56'],
    ['R$ 80', '80.00'],
    ['80.5', '80.50'],
    ['0,1', '0.10'],
  ])('%s → %s', (text, expected) => expect(parseMoney(text)).toBe(expected));

  it.each(['abc', '1,234,5', '-5', '12,345'])('recusa %s', (text) =>
    expect(parseMoney(text)).toBeNull(),
  );
});

describe('formulário de item', () => {
  const base = {
    name: 'Panela',
    room_id: 'r1',
    estimated_price: '',
    quantity: 1,
    planned_date: '',
    store_url: '',
    store_name: '',
    priority: 'media' as const,
    notes: '',
    already_owned: false,
  };

  it('campos vazios viram null', () => {
    expect(formToApi({ ...base, name: '  Panela  ', estimated_price: '99,9' })).toEqual({
      name: 'Panela',
      room_id: 'r1',
      estimated_price: '99.90',
      quantity: 1,
      planned_date: null,
      store_url: null,
      store_name: null,
      priority: 'media',
      notes: null,
      already_owned: false,
    });
  });

  it('item que já temos não leva valor, data nem link', () => {
    const body = formToApi({
      ...base,
      already_owned: true,
      estimated_price: '50',
      planned_date: '2027-02-01',
      store_url: 'https://loja.com/x',
    });
    expect(body).toMatchObject({
      already_owned: true,
      estimated_price: null,
      planned_date: null,
      store_url: null,
    });
  });

  it.each([
    [{ name: ' ' }, 'name'],
    [{ room_id: '' }, 'room_id'],
    [{ estimated_price: 'caro' }, 'estimated_price'],
    [{ quantity: 0 }, 'quantity'],
    [{ store_url: 'loja.com' }, 'store_url'],
  ])('valida %o', (change, field) => {
    const result = itemFormSchema.safeParse({ ...base, ...change });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe(field);
  });
});
