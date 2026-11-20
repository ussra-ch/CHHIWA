import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { orderResponse } from '../orders/orders.service.js';

export const restaurantZone = 'Africa/Casablanca';
export const localDay = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: restaurantZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
export function shiftDay(day: string, count: number) {
  return new Date(Date.parse(`${day}T12:00:00Z`) + count * 86400000)
    .toISOString()
    .slice(0, 10);
}
// Resolve civil midnight through the zone's actual offset, including Ramadan/DST.
export function midnight(day: string) {
  const civil = Date.parse(`${day}T00:00:00Z`);
  let instant = civil;
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: restaurantZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  for (let n = 0; n < 3; n++) {
    const parts = Object.fromEntries(
      fmt.formatToParts(new Date(instant)).map((p) => [p.type, p.value]),
    );
    const represented = Date.parse(
      `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`,
    );
    instant += civil - represented;
  }
  return new Date(instant);
}
export function reportingPeriod(days: number, now = new Date()) {
  const today = localDay(now);
  const first = shiftDay(today, -(days - 1));
  return {
    first,
    today,
    start: midnight(first),
    end: now,
    previousStart: midnight(shiftDay(first, -days)),
    previousEnd: midnight(first),
  };
}
type Group = {
  status: string;
  paymentStatus: string;
  type: string;
  _count: number;
  _sum: { total: Prisma.Decimal | null };
};
export function summarize(groups: Group[]) {
  let paid = new Prisma.Decimal(0),
    outstanding = new Prisma.Decimal(0),
    paidOrders = 0;
  let orders = 0,
    cancelled = 0,
    completed = 0;
  for (const g of groups) {
    orders += g._count;
    if (g.status === 'CANCELLED') {
      cancelled += g._count;
      continue;
    }
    if (g.status === 'COMPLETED') completed += g._count;
    if (g.paymentStatus === 'PAID') {
      paid = paid.add(g._sum.total ?? 0);
      paidOrders += g._count;
    }
    if (g.paymentStatus === 'UNPAID')
      outstanding = outstanding.add(g._sum.total ?? 0);
  }
  return {
    orders,
    cancelled,
    completed,
    paidOrders,
    paidTotal: paid.toFixed(2),
    outstanding: outstanding.toFixed(2),
    averageBasket: paidOrders ? paid.div(paidOrders).toFixed(2) : '0.00',
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly db: DatabaseService) {}
  async get(days = 7) {
    const now = new Date(),
      period = reportingPeriod(days, now);
    const active = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'] as const;
    return this.db.$transaction(
      async (tx) => {
        const where = {
          createdAt: { gte: period.start, lte: period.end },
          currency: 'MAD',
        };
        const [
          groups,
          previous,
          trend,
          top,
          menuTotal,
          visible,
          noPhoto,
          noIngredients,
          categories,
          ingredients,
          allergens,
          faqs,
          draftFaqs,
          conversations,
          messages,
          handoffs,
          users,
          customers,
          queueTotal,
          queue,
        ] = await Promise.all([
          tx.order.groupBy({
            by: ['status', 'paymentStatus', 'type'],
            where,
            _count: true,
            _sum: { total: true },
          }),
          tx.order.groupBy({
            by: ['status', 'paymentStatus', 'type'],
            where: {
              currency: 'MAD',
              createdAt: { gte: period.previousStart, lt: period.previousEnd },
            },
            _count: true,
            _sum: { total: true },
          }),
          tx.$queryRaw<
            { day: string; orders: number; paidTotal: string }[]
          >`SELECT to_char(created_at AT TIME ZONE 'Africa/Casablanca', 'YYYY-MM-DD') AS day, COUNT(*)::int AS orders, COALESCE(SUM(CASE WHEN payment_status = 'PAID' AND status <> 'CANCELLED' THEN total ELSE 0 END), 0)::text AS "paidTotal" FROM orders WHERE created_at >= ${period.start} AND created_at <= ${period.end} AND currency = 'MAD' GROUP BY day ORDER BY day`,
          tx.orderItem.groupBy({
            by: ['menuItemId', 'itemName'],
            where: {
              order: {
                ...where,
                paymentStatus: 'PAID',
                status: { not: 'CANCELLED' },
              },
            },
            _sum: { quantity: true, lineTotal: true },
            orderBy: { _sum: { quantity: 'desc' } },
            take: 5,
          }),
          tx.menuItem.count(),
          tx.menuItem.count({
            where: { isAvailable: true, category: { isActive: true } },
          }),
          tx.menuItem.count({
            where: {
              isAvailable: true,
              category: { isActive: true },
              OR: [{ imageUrl: null }, { imageUrl: '' }],
            },
          }),
          tx.menuItem.count({
            where: {
              isAvailable: true,
              category: { isActive: true },
              ingredients: { none: {} },
            },
          }),
          tx.menuCategory.count({ where: { isActive: true } }),
          tx.ingredient.count(),
          tx.ingredient.count({ where: { isAllergen: true } }),
          tx.faq.count({ where: { isPublished: true } }),
          tx.faq.count({ where: { isPublished: false } }),
          tx.chatbotConversation.count({
            where: { createdAt: { gte: period.start, lte: period.end } },
          }),
          tx.chatbotMessage.count({
            where: {
              role: 'USER',
              createdAt: { gte: period.start, lte: period.end },
            },
          }),
          tx.chatbotMessage.count({
            where: {
              role: 'ASSISTANT',
              createdAt: { gte: period.start, lte: period.end },
              metadata: { path: ['handoff'], equals: true },
            },
          }),
          tx.user.count({
            where: {
              role: 'CUSTOMER',
              createdAt: { gte: period.start, lte: period.end },
            },
          }),
          tx.$queryRaw<
            { count: number }[]
          >`SELECT COUNT(DISTINCT customer_phone)::int AS count FROM orders WHERE created_at >= ${period.start} AND created_at <= ${period.end} AND currency = 'MAD' AND status <> 'CANCELLED'`,
          tx.order.count({ where: { status: { in: [...active] } } }),
          tx.order.findMany({
            where: { status: { in: [...active] } },
            include: { items: true },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            take: 8,
          }),
        ]);
        const topIds = top.flatMap((t) => (t.menuItemId ? [t.menuItemId] : []));
        const photos = await tx.menuItem.findMany({
          where: { id: { in: topIds } },
          select: { id: true, imageUrl: true, slug: true },
        });
        const summary = summarize(groups);
        const series = Array.from({ length: days }, (_, i) => {
          const day = shiftDay(period.first, i),
            point = trend.find((t) => t.day === day);
          return {
            day,
            orders: point?.orders ?? 0,
            paidTotal: new Prisma.Decimal(point?.paidTotal ?? 0).toFixed(2),
          };
        });
        return {
          generatedAt: now.toISOString(),
          timezone: restaurantZone,
          currency: 'MAD',
          days,
          period: {
            from: period.start.toISOString(),
            to: period.end.toISOString(),
            firstDay: period.first,
            lastDay: period.today,
          },
          revenueBasis:
            'Orders created in the selected period and currently PAID, excluding CANCELLED orders. Payment receipt timestamps and profit/costs are not tracked.',
          summary,
          previous: summarize(previous),
          series,
          statuses: [
            'PENDING',
            'CONFIRMED',
            'PREPARING',
            'READY',
            'COMPLETED',
            'CANCELLED',
          ].map((status) => ({
            status,
            _count: groups
              .filter((g) => g.status === status)
              .reduce((n, g) => n + g._count, 0),
          })),
          channels: ['PICKUP', 'DINE_IN', 'DELIVERY'].map((type) => ({
            type,
            count: groups
              .filter((g) => g.type === type)
              .reduce((n, g) => n + g._count, 0),
          })),
          topDishes: top.map((t) => ({
            id: t.menuItemId,
            name: t.itemName,
            quantity: t._sum.quantity ?? 0,
            revenue: t._sum.lineTotal?.toFixed(2) ?? '0.00',
            imageUrl:
              photos.find((p) => p.id === t.menuItemId)?.imageUrl ?? null,
            slug: photos.find((p) => p.id === t.menuItemId)?.slug ?? null,
          })),
          menu: {
            total: menuTotal,
            visible,
            unavailable: menuTotal - visible,
            missingPhotos: noPhoto,
            missingIngredients: noIngredients,
            categories,
            ingredients,
            allergens,
            publishedFaqs: faqs,
            draftFaqs,
          },
          assistant: {
            conversations,
            messages,
            handoffs,
            providerConfigured: Boolean(
              process.env.OPENAI_API_KEY && process.env.OPENAI_CHAT_MODEL,
            ),
          },
          customers: { ordering: customers[0]?.count ?? 0, newAccounts: users },
          queue: { total: queueTotal, items: queue.map(orderResponse) },
          // Backwards-compatible fields for older staff clients.
          since: period.start.toISOString(),
          collectedTotal: summary.paidTotal,
          unavailableDishes: menuTotal - visible,
        };
      },
      { isolationLevel: 'RepeatableRead', timeout: 15000 },
    );
  }
}
