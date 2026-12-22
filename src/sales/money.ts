import { BadRequestException } from '@nestjs/common';

const MAX_MONEY_CENTS = 999_999_999_999n;

export function moneyToCents(value: string | number): bigint {
  const match = /^(0|[1-9]\d{0,9})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) {
    throw new BadRequestException(
      'Money values must be non-negative with at most 2 decimals',
    );
  }

  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
}

export function centsToMoney(value: bigint): string {
  if (value < 0n || value > MAX_MONEY_CENTS) {
    throw new BadRequestException('Invoice amount exceeds the supported range');
  }

  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}
