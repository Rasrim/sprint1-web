import { describe, expect, it } from 'vitest';
import { centsToMoney, moneyToCents } from './money.js';

describe('currency helpers', () => {
  it('preserves decimal currency precision without floating-point math', () => {
    expect(moneyToCents('12.30')).toBe(1230n);
    expect(moneyToCents(0.1)).toBe(10n);
    expect(centsToMoney(1230n)).toBe('12.30');
  });

  it('rejects invalid currency values and amounts outside DECIMAL range', () => {
    expect(() => moneyToCents('-1.00')).toThrow();
    expect(() => moneyToCents('1.001')).toThrow();
    expect(() => moneyToCents('10000000000')).toThrow();
    expect(() => centsToMoney(1_000_000_000_000n)).toThrow();
  });
});
