import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { Order, OrderItem } from '../generated/prisma/client.js';
import type { Actor } from '../auth/access.js';
import { digest, stableJson, validToken } from '../common/crypto.js';
import { itemInclude } from '../catalog/catalog.service.js';
import type {
  BasketDto,
  CreateOrderDto,
  OrdersQueryDto,
  OrderStatusDto,
} from './orders.dto.js';
import { priceBasket } from './checkout.js';

export function orderResponse(order: Order & { items?: OrderItem[] }) {
  const {
    guestTokenHash: _secret,
    requestHash: _fingerprint,
    checkoutKey: _key,
    ...safe
  } = order;
  return { ...safe, orderNumber: order.orderNumber.toString() };
}

export const transitions = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
} as const;

@Injectable()
export class OrdersService {
  constructor(private readonly db: DatabaseService) {}

  async quote(input: BasketDto) {
    const menu = await this.db.menuItem.findMany({
      where: { id: { in: input.items.map((item) => item.menuItemId) } },
      include: itemInclude,
    });
    return { ...priceBasket(input, menu), paymentMethods: ['CASH'] };
  }

  async create(input: CreateOrderDto, actor?: Actor, guestToken?: string) {
    if (!actor && !validToken(guestToken))
      throw new BadRequestException(
        'Guests must supply a random 32-byte base64url X-Guest-Token',
      );
    const guestTokenHash = actor ? null : digest(guestToken!);
    const requestHash = digest(stableJson(input));
    const replay = (order: Order & { items: OrderItem[] }) => {
      if (
        actor
          ? order.userId !== actor.id
          : order.userId !== null || order.guestTokenHash !== guestTokenHash
      )
        throw new NotFoundException();
      if (order.requestHash !== requestHash)
        throw new ConflictException(
          'Checkout key was already used with different input',
        );
      return orderResponse(order);
    };
    const existing = await this.db.order.findUnique({
      where: { checkoutKey: input.checkoutKey },
      include: { items: true },
    });
    if (existing) return replay(existing);
    try {
      const order = await this.db.$transaction(
        async (tx) => {
          const menu = await tx.menuItem.findMany({
            where: { id: { in: input.items.map((item) => item.menuItemId) } },
            include: itemInclude,
          });
          const priced = priceBasket(input, menu);
          if (!priced.total.equals(input.expectedTotal))
            throw new ConflictException(
              'Prices changed; request a fresh quote before confirming',
            );
          const { items, ...totals } = priced;
          return tx.order.create({
            data: {
              ...totals,
              type: input.type,
              userId: actor?.id,
              guestTokenHash,
              checkoutKey: input.checkoutKey,
              requestHash,
              customerName: input.customerName,
              customerPhone: input.customerPhone,
              deliveryAddress: input.deliveryAddress
                ? {
                    street: input.deliveryAddress.street,
                    city: input.deliveryAddress.city,
                    details: input.deliveryAddress.details,
                  }
                : undefined,
              notes: input.notes,
              items: { create: items },
            },
            include: { items: true },
          });
        },
        { isolationLevel: 'Serializable' },
      );
      return orderResponse(order);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2034'].includes(error.code)
      ) {
        const duplicate = await this.db.order.findUnique({
          where: { checkoutKey: input.checkoutKey },
          include: { items: true },
        });
        if (duplicate) return replay(duplicate);
        throw new ConflictException(
          'Concurrent checkout; retry using the same checkout key',
        );
      }
      throw error;
    }
  }

  async list(query: OrdersQueryDto, actor?: Actor) {
    const where: Prisma.OrderWhereInput = {
      ...(actor ? { userId: actor.id } : {}),
      status: query.status,
      paymentStatus: query.paymentStatus,
      type: query.type,
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { customerName: { contains: query.search, mode: 'insensitive' } },
              { customerPhone: { contains: query.search } },
              ...(/^#?\d{1,18}$/.test(query.search)
                ? [{ orderNumber: BigInt(query.search.replace('#', '')) }]
                : []),
            ],
          }
        : {}),
    };
    if (query.from && query.to && new Date(query.from) > new Date(query.to))
      throw new BadRequestException('Start date must precede end date');
    const [items, total] = await this.db.$transaction([
      this.db.order.findMany({
        where,
        include: { items: true },
        skip: query.offset,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.db.order.count({ where }),
    ]);
    return {
      items: items.map(orderResponse),
      total,
      offset: query.offset,
      limit: query.limit,
    };
  }

  async get(id: string, actor?: Actor, guestToken?: string, staff = false) {
    const where = staff
      ? { id }
      : actor
        ? { id, userId: actor.id }
        : validToken(guestToken)
          ? { id, userId: null, guestTokenHash: digest(guestToken) }
          : { id, userId: '__denied__' };
    if (!staff && !actor && !validToken(guestToken))
      throw new NotFoundException();
    const order = await this.db.order.findFirst({
      where,
      include: { items: true },
    });
    if (!order) throw new NotFoundException();
    return orderResponse(order);
  }

  async status(id: string, input: OrderStatusDto) {
    const allowed: readonly string[] = transitions[input.expectedStatus];
    if (!allowed.includes(input.status))
      throw new BadRequestException('Invalid order status transition');
    const result = await this.db.order.updateMany({
      where: {
        id,
        status: input.expectedStatus,
        ...(input.status === 'CANCELLED'
          ? { paymentStatus: 'UNPAID' as const }
          : {}),
        ...(input.status === 'COMPLETED'
          ? { paymentStatus: 'PAID' as const }
          : {}),
      },
      data: { status: input.status },
    });
    if (!result.count)
      throw new ConflictException(
        'Order changed, payment is outstanding, or cancellation requires a refund',
      );
    return this.get(id, undefined, undefined, true);
  }

  async collectCash(id: string) {
    const result = await this.db.order.updateMany({
      where: {
        id,
        paymentStatus: 'UNPAID',
        status: { in: ['CONFIRMED', 'PREPARING', 'READY'] },
      },
      data: { paymentStatus: 'PAID' },
    });
    if (!result.count)
      throw new ConflictException(
        'Payment cannot be collected in the current state',
      );
    return this.get(id, undefined, undefined, true);
  }
}
