import { describe, expect, it } from 'vitest';

import { brl, dateBR, sumMoney } from './format';

describe('formatação', () => {
  it('valores em reais', () => {
    expect(brl('459.90')).toBe('R$ 459,90');
    expect(brl('1234567.5')).toBe('R$ 1.234.567,50');
    expect(brl(null)).toBe('—');
  });

  it('datas no formato brasileiro, sem voltar um dia pelo fuso', () => {
    expect(dateBR('2027-01-10')).toBe('10/01/2027');
    expect(dateBR(null)).toBe('—');
  });

  it('soma em centavos', () => {
    expect(sumMoney(['0.10', '0.20', null])).toBe(0.3);
  });
});
