const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const DATE = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "459.90" → "R$ 459,90". Vazio → "—". */
export function brl(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return BRL.format(Number(value)).replace(/\s/g, ' ');
}

/** "2027-01-10" → "10/01/2027". */
export function dateBR(value: string | null | undefined): string {
  if (!value) return '—';
  return DATE.format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}

/** Soma valores em centavos, sem erro de ponto flutuante. */
export function sumMoney(values: (string | null | undefined)[]): number {
  const cents = values.reduce((total, v) => total + (v ? Math.round(Number(v) * 100) : 0), 0);
  return cents / 100;
}

export const PRIORITY_LABEL = { alta: 'Alta', media: 'Média', baixa: 'Baixa' } as const;
