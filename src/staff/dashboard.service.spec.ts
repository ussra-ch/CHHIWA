import { Prisma } from '../generated/prisma/client.js';
import {
  localDay,
  midnight,
  reportingPeriod,
  summarize,
} from './dashboard.service.js';

describe('restaurant reporting', () => {
  it('uses Casablanca civil midnight and preserves the correct day across UTC boundaries', () => {
    expect(localDay(new Date('2026-11-19T23:30:00Z'))).toBe('2026-11-20');
    expect(midnight('2026-11-20').toISOString()).toBe(
      '2026-11-19T23:00:00.000Z',
    );
    expect(midnight('2026-03-01').toISOString()).toBe(
      '2026-03-01T00:00:00.000Z',
    );
    const period = reportingPeriod(7, new Date('2026-11-20T11:00:00Z'));
    expect(period.first).toBe('2026-11-14');
    expect(period.previousEnd.getTime()).toBe(period.start.getTime());
    expect(localDay(period.previousStart)).toBe('2026-11-07');
  });
  it('excludes cancelled and refunded amounts, and computes money without binary rounding', () => {
    const group = (
      status: string,
      paymentStatus: string,
      amount: string,
      count = 1,
    ) => ({
      status,
      paymentStatus,
      type: 'PICKUP',
      _count: count,
      _sum: { total: new Prisma.Decimal(amount) },
    });
    const result = summarize([
      group('COMPLETED', 'PAID', '0.10'),
      group('READY', 'PAID', '0.20'),
      group('CANCELLED', 'PAID', '999.00'),
      group('CONFIRMED', 'UNPAID', '65.00'),
      group('COMPLETED', 'REFUNDED', '20.00'),
    ]);
    expect(result).toMatchObject({
      paidTotal: '0.30',
      paidOrders: 2,
      averageBasket: '0.15',
      outstanding: '65.00',
      orders: 5,
      cancelled: 1,
    });
    expect(summarize([])).toMatchObject({
      paidTotal: '0.00',
      averageBasket: '0.00',
      orders: 0,
    });
  });
});
