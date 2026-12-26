import { z } from 'zod';

import type { Item, ItemCreate, Priority } from '../api/types';

/**
 * Converte o valor digitado em reais para o formato da API ("459.90").
 * Aceita "459,90", "1.234,56", "R$ 80", "80.5". Devolve null se não for um valor.
 */
export function parseMoney(text: string): string | null {
  let value = text.replace(/R\$|\s/g, '');
  if (!value) return null;
  if (value.includes(',')) value = value.replace(/\./g, '').replace(',', '.');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) return null;
  return Number(value).toFixed(2);
}

/** "459.90" → "459,90" para mostrar no campo. */
export function moneyToInput(value: string | null | undefined): string {
  return value ? value.replace('.', ',') : '';
}

const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, message).optional().or(z.literal(''));

export const itemFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Dê um nome para o item.')
    .max(120, 'Use no máximo 120 caracteres.'),
  room_id: z.string().min(1, 'Escolha o cômodo.'),
  estimated_price: z
    .string()
    .trim()
    .refine((v) => v === '' || parseMoney(v) !== null, 'Use um valor como 459,90.'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Informe a quantidade.' })
    .int('Use um número inteiro.')
    .min(1, 'A quantidade mínima é 1.')
    .max(9999, 'Quantidade muito alta.'),
  planned_date: z.string().optional(),
  store_url: optionalText(2048, 'Link muito longo.').refine(
    (v) => !v || /^https?:\/\/\S+\.\S+/i.test(v),
    'Cole o link completo, começando com http:// ou https://',
  ),
  store_name: optionalText(200, 'Use no máximo 200 caracteres.'),
  priority: z.enum(['alta', 'media', 'baixa']),
  notes: optionalText(2000, 'Use no máximo 2000 caracteres.'),
  /** "Já temos": item que a casa já tem. Conta como pronto e fica fora do gasto. */
  already_owned: z.boolean(),
});

export type ItemFormValues = z.input<typeof itemFormSchema>;

export function itemToForm(item: Item): ItemFormValues {
  return {
    name: item.name,
    room_id: item.room_id,
    estimated_price: moneyToInput(item.estimated_price),
    quantity: item.quantity,
    planned_date: item.planned_date ?? '',
    store_url: item.store_url ?? '',
    store_name: item.store_name ?? '',
    priority: item.priority,
    notes: item.notes ?? '',
    already_owned: item.already_owned,
  };
}

export function emptyForm(roomId: string): ItemFormValues {
  return {
    name: '',
    room_id: roomId,
    estimated_price: '',
    quantity: 1,
    planned_date: '',
    store_url: '',
    store_name: '',
    priority: 'media' as Priority,
    notes: '',
    already_owned: false,
  };
}

/** Campos do formulário. Comprado, valor pago e data da compra ficam de fora: editar não mexe neles. */
export type ItemFields = Omit<ItemCreate, 'purchased' | 'paid_price' | 'purchased_at'> & {
  already_owned: boolean;
};

/**
 * Valores validados → corpo da API (vazios viram null). Item que já temos não leva
 * valor estimado, data prevista nem loja: não vai ser comprado.
 */
export function formToApi(values: ItemFormValues): ItemFields {
  const parsed = itemFormSchema.parse(values);
  const owned = parsed.already_owned;
  return {
    name: parsed.name,
    room_id: parsed.room_id,
    estimated_price: !owned && parsed.estimated_price ? parseMoney(parsed.estimated_price) : null,
    quantity: parsed.quantity,
    planned_date: (!owned && parsed.planned_date) || null,
    store_url: (!owned && parsed.store_url) || null,
    store_name: (!owned && parsed.store_name) || null,
    priority: parsed.priority,
    notes: parsed.notes || null,
    already_owned: owned,
  };
}
