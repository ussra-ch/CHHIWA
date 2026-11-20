import { Prisma } from '../src/generated/prisma/client.js';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/common/http.js';
import { AiService } from '../src/chatbot/ai.service.js';
import { ChatbotService } from '../src/chatbot/chatbot.service.js';
import { opaqueToken } from '../src/common/crypto.js';

describe('CHHIWA API (real PostgreSQL)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let token: string;
  let outsiderToken: string;
  let userId: string;
  let outsiderId: string;
  let categoryId: string;
  let itemId: string;
  let hiddenId: string;
  let orderId: string;
  let guestOrderId: string;
  let conversationId: string;
  const guestToken = opaqueToken();
  const marker = randomUUID();
  const email = `api-test-${marker}@example.com`;
  const password = 'Test-only-secret-12345';
  const url = (path: string) => `/api/v1${path}`;
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const order = () => ({
    checkoutKey: randomUUID(),
    type: 'PICKUP',
    customerName: 'API Test',
    customerPhone: '+212600000001',
    expectedTotal: '65.00',
    items: [{ menuItemId: itemId, quantity: 1 }],
  });

  beforeAll(async () => {
    vi.stubEnv('DELIVERY_ENABLED', 'false');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AiService)
      .useValue({ answer: async () => null })
      .compile();
    app = module.createNestApplication();
    configureHttp(app);
    await app.init();
    db = app.get(DatabaseService);
    const first = await request(app.getHttpServer())
      .post(url('/auth/register'))
      .send({ name: 'API Test', email, password })
      .expect(201);
    token = first.body.token;
    userId = first.body.user.id;
    const second = await request(app.getHttpServer())
      .post(url('/auth/register'))
      .send({ name: 'Other Test', email: `other-${email}`, password })
      .expect(201);
    outsiderToken = second.body.token;
    outsiderId = second.body.user.id;
    const category = await db.menuCategory.create({
      data: { name: `Test ${marker}`, slug: `test-${marker}` },
    });
    categoryId = category.id;
    const item = await db.menuItem.create({
      data: {
        categoryId,
        name: `Tajine ${marker}`,
        slug: `tajine-${marker}`,
        price: '65.00',
        dietaryTags: ['VEGETARIAN'],
      },
    });
    itemId = item.id;
    const hidden = await db.menuItem.create({
      data: {
        categoryId,
        name: 'Hidden test dish',
        slug: `hidden-${marker}`,
        price: '35.00',
        isAvailable: false,
      },
    });
    hiddenId = hidden.id;
  }, 30000);

  afterAll(async () => {
    if (db) {
      const users = [userId, outsiderId].filter(Boolean);
      await db.chatbotConversation.deleteMany({
        where: {
          OR: [
            { userId: { in: users } },
            ...(conversationId ? [{ id: conversationId }] : []),
          ],
        },
      });
      await db.order.deleteMany({
        where: {
          OR: [
            { userId: { in: users } },
            ...(guestOrderId ? [{ id: guestOrderId }] : []),
          ],
        },
      });
      if (categoryId) {
        await db.menuItem.deleteMany({ where: { categoryId } });
        await db.menuCategory.delete({ where: { id: categoryId } });
      }
      await db.user.deleteMany({ where: { id: { in: users } } });
    }
    if (app) await app.close();
    vi.unstubAllEnvs();
  });

  it('exposes readiness and actual configured payment capabilities', async () => {
    await request(app.getHttpServer())
      .get(url('/health'))
      .expect(200, { status: 'ok' });
    const store = await request(app.getHttpServer())
      .get(url('/store'))
      .expect(200);
    expect(store.body.paymentMethods).toEqual(['CASH']);
    expect(store.body.orderTypes).not.toContain('DELIVERY');
  });

  it('protects account data and refuses mass assignment of roles', async () => {
    await request(app.getHttpServer()).get(url('/auth/me')).expect(401);
    const me = await request(app.getHttpServer())
      .get(url('/auth/me'))
      .set(auth())
      .expect(200);
    expect(me.body.passwordHash).toBeUndefined();
    expect(me.body.role).toBe('CUSTOMER');
    await request(app.getHttpServer())
      .patch(url('/auth/me'))
      .set(auth())
      .send({ name: 'API Test', phone: null })
      .expect(400);
    await request(app.getHttpServer())
      .patch(url('/auth/me'))
      .set(auth())
      .send({ name: 'API Test', role: 'ADMIN' })
      .expect(400);
    await request(app.getHttpServer())
      .get(url('/staff/users'))
      .set(auth())
      .expect(403);
    await request(app.getHttpServer())
      .get(url('/auth/me'))
      .set('Authorization', 'Bearer not-a-session')
      .expect(401);
  });

  it('filters hidden dishes, validates pagination, and uses explicit dietary tags', async () => {
    const result = await request(app.getHttpServer())
      .get(url(`/menu/items?categoryId=${categoryId}&vegetarian=true`))
      .expect(200);
    expect(result.body.items.map((item: { id: string }) => item.id)).toEqual([
      itemId,
    ]);
    await request(app.getHttpServer())
      .get(url(`/menu/items/${hiddenId}`))
      .expect(404);
    await request(app.getHttpServer())
      .get(url('/menu/items?limit=9999'))
      .expect(400);
    await request(app.getHttpServer())
      .get(url('/menu/items/not-a-uuid'))
      .expect(400);
  });

  it('quotes exact server prices and rejects price injection and unavailable dishes', async () => {
    const basket = {
      type: 'PICKUP',
      items: [{ menuItemId: itemId, quantity: 3 }],
    };
    const result = await request(app.getHttpServer())
      .post(url('/checkout/quote'))
      .send(basket)
      .expect(200);
    expect(result.body.total).toBe('195');
    await request(app.getHttpServer())
      .post(url('/checkout/quote'))
      .send({ ...basket, subtotal: '0.01' })
      .expect(400);
    await request(app.getHttpServer())
      .post(url('/checkout/quote'))
      .send({ type: 'PICKUP', items: [{ menuItemId: hiddenId, quantity: 1 }] })
      .expect(409);
    await request(app.getHttpServer())
      .post(url('/checkout/quote'))
      .send({ type: 'DELIVERY', items: basket.items })
      .expect(400);
    await request(app.getHttpServer())
      .post(url('/orders'))
      .set(auth())
      .send({ ...order(), expectedTotal: '0.01' })
      .expect(409);
  });

  it('creates one order for concurrent checkout keys and hides ownership secrets', async () => {
    const input = order();
    const responses = await Promise.all(
      [1, 2].map(() =>
        request(app.getHttpServer())
          .post(url('/orders'))
          .set(auth())
          .send(input),
      ),
    );
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    expect(responses[0].body.id).toBe(responses[1].body.id);
    orderId = responses[0].body.id;
    expect(typeof responses[0].body.orderNumber).toBe('string');
    expect(responses[0].body.guestTokenHash).toBeUndefined();
    expect(responses[0].body.requestHash).toBeUndefined();
    await request(app.getHttpServer())
      .post(url('/orders'))
      .set(auth())
      .send({ ...input, customerName: 'Changed input' })
      .expect(409);
    await request(app.getHttpServer())
      .get(url(`/orders/${orderId}`))
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .get(url(`/orders/${orderId}`))
      .expect(404);
    await request(app.getHttpServer())
      .post(url('/orders'))
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send(input)
      .expect(404);
  });

  it('requires the guest capability to create, retry and track guest orders', async () => {
    const input = order();
    await request(app.getHttpServer())
      .post(url('/orders'))
      .send(input)
      .expect(400);
    const created = await request(app.getHttpServer())
      .post(url('/orders'))
      .set('X-Guest-Token', guestToken)
      .send(input)
      .expect(201);
    guestOrderId = created.body.id;
    await request(app.getHttpServer())
      .get(url(`/orders/${guestOrderId}`))
      .set('X-Guest-Token', guestToken)
      .expect(200);
    await request(app.getHttpServer())
      .get(url(`/orders/${guestOrderId}`))
      .set('X-Guest-Token', opaqueToken())
      .expect(404);
    const replay = await request(app.getHttpServer())
      .post(url('/orders'))
      .set('X-Guest-Token', guestToken)
      .send(input)
      .expect(201);
    expect(replay.body.id).toBe(guestOrderId);
  });

  it('keeps conversations private and makes message retries idempotent', async () => {
    const convo = await request(app.getHttpServer())
      .post(url('/chatbot/conversations'))
      .set('X-Guest-Token', guestToken)
      .send({ locale: 'fr' })
      .expect(201);
    conversationId = convo.body.id;
    expect(convo.body.guestTokenHash).toBeUndefined();
    await request(app.getHttpServer())
      .get(url(`/chatbot/conversations/${conversationId}`))
      .expect(404);
    const input = {
      requestKey: randomUUID(),
      expectedVersion: 0,
      content: `Tajine ${marker}`,
    };
    const simultaneous = await Promise.all(
      [1, 2].map(() =>
        request(app.getHttpServer())
          .post(url(`/chatbot/conversations/${conversationId}/messages`))
          .set('X-Guest-Token', guestToken)
          .send(input),
      ),
    );
    expect(simultaneous.map((reply) => reply.status)).toEqual([200, 200]);
    expect(simultaneous[0].body.message.id).toBe(
      simultaneous[1].body.message.id,
    );
    expect(simultaneous.map((reply) => reply.body.version)).toEqual([1, 1]);
    const reply = simultaneous[0];
    expect(
      reply.body.message.metadata.sources.some(
        (source: { id: string }) => source.id === itemId,
      ),
    ).toBe(true);
    const repeated = await request(app.getHttpServer())
      .post(url(`/chatbot/conversations/${conversationId}/messages`))
      .set('X-Guest-Token', guestToken)
      .send(input)
      .expect(200);
    expect(repeated.body.message.id).toBe(reply.body.message.id);
    expect(await db.chatbotMessage.count({ where: { conversationId } })).toBe(
      2,
    );
    await request(app.getHttpServer())
      .post(url(`/chatbot/conversations/${conversationId}/messages`))
      .set('X-Guest-Token', guestToken)
      .send({ ...input, requestKey: randomUUID() })
      .expect(409);
  });

  it('persists dietary memory atomically, isolates conversations and clears it on deletion', async () => {
    const create = () =>
      request(app.getHttpServer())
        .post(url('/chatbot/conversations'))
        .set(auth())
        .send({ locale: 'fr' });
    const first = await create().expect(201);
    const send = (
      id: string,
      content: string,
      expectedVersion: number,
      requestKey = randomUUID(),
    ) =>
      request(app.getHttpServer())
        .post(url(`/chatbot/conversations/${id}/messages`))
        .set(auth())
        .send({ content, expectedVersion, requestKey });
    const key = randomUUID();
    await send(
      first.body.id,
      'Je suis allergique aux amandes et au lait, budget 60 MAD',
      0,
      key,
    ).expect(200);
    const replay = await send(
      first.body.id,
      'Je suis allergique aux amandes et au lait, budget 60 MAD',
      0,
      key,
    ).expect(200);
    expect(replay.body.version).toBe(1);
    const next = await send(first.body.id, 'Et un dessert ?', 1).expect(200);
    expect(next.body.message.metadata.handoff).toBe(true);
    expect(next.body.message.content).toContain('traces');
    const stored = await db.chatbotConversation.findUniqueOrThrow({
      where: { id: first.body.id },
    });
    expect(stored.metadata).toMatchObject({
      preferences: { allergies: ['lait', 'amandes'], budget: 60 },
    });
    const second = await create().expect(201);
    const clean = await send(second.body.id, 'Bonjour', 0).expect(200);
    expect(clean.body.message.metadata.handoff).toBe(false);
    await request(app.getHttpServer())
      .get(url(`/chatbot/conversations/${first.body.id}`))
      .set({ Authorization: `Bearer ${outsiderToken}` })
      .expect(404);
    await request(app.getHttpServer())
      .delete(url(`/chatbot/conversations/${first.body.id}`))
      .set(auth())
      .expect(200);
    expect(
      await db.chatbotMessage.count({
        where: { conversationId: first.body.id },
      }),
    ).toBe(0);
  });

  it('understands the reported Darija and cinnamon turns in a real conversation', async () => {
    const convo = await request(app.getHttpServer())
      .post(url('/chatbot/conversations'))
      .set(auth())
      .send({ locale: 'fr' })
      .expect(201);
    // Service-level turns retain real PostgreSQL transactions without spending the
    // suite's shared per-IP HTTP quota (controller behavior is exercised above).
    const send = (content: string, expectedVersion: number) =>
      app
        .get(ChatbotService)
        .message(
          convo.body.id,
          { content, expectedVersion, requestKey: randomUUID() },
          { id: userId, role: 'CUSTOMER', sessionId: randomUUID() },
        );
    const craving = await send(
      'brit nakol chi haja malha w hlwa en meme temps',
      0,
    );
    expect(craving.message.content).not.toContain('Je n’ai pas');
    const allergy = await send('je suis allergique en vers la canelle', 1);
    expect(allergy.message.content).toContain('cannelle');
    const clarify = await send('la canelle', 2);
    expect(clarify.message.content).not.toContain('Chno smit');
    const stored = await db.chatbotConversation.findUniqueOrThrow({
      where: { id: convo.body.id },
    });
    expect(stored.locale).toBe('dar');
    expect(stored.metadata).toMatchObject({
      preferences: { allergies: ['cannelle'], pendingAllergy: false },
    });
  });

  it('hands allergen questions to staff', async () => {
    const result = await request(app.getHttpServer())
      .post(url(`/chatbot/conversations/${conversationId}/messages`))
      .set('X-Guest-Token', guestToken)
      .send({
        requestKey: randomUUID(),
        expectedVersion: 1,
        content: 'Est-ce garanti sans gluten ?',
      })
      .expect(200);
    expect(result.body.message.metadata.handoff).toBe(true);
    expect(result.body.message.content).toContain('confirmez');
  });

  it('limits staff transitions and requires payment before completion', async () => {
    await db.user.update({ where: { id: userId }, data: { role: 'STAFF' } });
    await request(app.getHttpServer())
      .get(url('/staff/orders'))
      .set(auth())
      .expect(200);
    await request(app.getHttpServer())
      .patch(url(`/staff/orders/${orderId}/status`))
      .set(auth())
      .send({ expectedStatus: 'PENDING', status: 'COMPLETED' })
      .expect(400);
    for (const [expectedStatus, status] of [
      ['PENDING', 'CONFIRMED'],
      ['CONFIRMED', 'PREPARING'],
      ['PREPARING', 'READY'],
    ]) {
      await request(app.getHttpServer())
        .patch(url(`/staff/orders/${orderId}/status`))
        .set(auth())
        .send({ expectedStatus, status })
        .expect(200);
    }
    await request(app.getHttpServer())
      .patch(url(`/staff/orders/${orderId}/status`))
      .set(auth())
      .send({ expectedStatus: 'READY', status: 'COMPLETED' })
      .expect(409);
    await request(app.getHttpServer())
      .post(url(`/staff/orders/${orderId}/collect-cash`))
      .set(auth())
      .expect(200);
    await request(app.getHttpServer())
      .patch(url(`/staff/orders/${orderId}/status`))
      .set(auth())
      .send({ expectedStatus: 'READY', status: 'COMPLETED' })
      .expect(200);
    await request(app.getHttpServer())
      .get(url('/staff/users'))
      .set(auth())
      .expect(403);
  });

  it('synchronizes knowledge and rechecks availability live on every response', async () => {
    await request(app.getHttpServer())
      .post(url('/staff/knowledge/synchronize'))
      .set(auth())
      .send({ menuItemIds: [itemId], faqIds: [] })
      .expect(200);
    await request(app.getHttpServer())
      .patch(url(`/staff/menu/items/${itemId}/availability`))
      .set(auth())
      .send({ isAvailable: false })
      .expect(200);
    const reply = await request(app.getHttpServer())
      .post(url(`/chatbot/conversations/${conversationId}/messages`))
      .set('X-Guest-Token', guestToken)
      .send({
        requestKey: randomUUID(),
        expectedVersion: 2,
        content: `Tajine ${marker}`,
      })
      .expect(200);
    expect(
      reply.body.message.metadata.sources.some(
        (source: { id: string }) => source.id === itemId,
      ),
    ).toBe(false);
  });

  it('protects restaurant reporting and provides consistent Casablanca aggregates and staff filters', async () => {
    await request(app.getHttpServer()).get(url('/staff/dashboard')).expect(401);
    await request(app.getHttpServer())
      .get(url('/staff/dashboard'))
      .set({ Authorization: `Bearer ${outsiderToken}` })
      .expect(403);
    await request(app.getHttpServer())
      .get(url('/staff/users'))
      .set(auth())
      .expect(403);
    await request(app.getHttpServer())
      .get(url('/staff/dashboard?days=365'))
      .set(auth())
      .expect(400);
    const report = await request(app.getHttpServer())
      .get(url('/staff/dashboard?days=7'))
      .set(auth())
      .expect(200);
    expect(report.body.timezone).toBe('Africa/Casablanca');
    expect(report.body.series).toHaveLength(7);
    expect(report.body.summary.orders).toBe(
      report.body.statuses.reduce(
        (n: number, s: { _count: number }) => n + s._count,
        0,
      ),
    );
    const seriesTotal = report.body.series.reduce(
      (n: Prisma.Decimal, p: { paidTotal: string }) => n.add(p.paidTotal),
      new Prisma.Decimal(0),
    );
    expect(seriesTotal.toFixed(2)).toBe(report.body.summary.paidTotal);
    expect(
      report.body.queue.items.every(
        (o: { status: string; guestTokenHash?: string }) =>
          !['CANCELLED', 'COMPLETED'].includes(o.status) && !o.guestTokenHash,
      ),
    ).toBe(true);
    expect(report.body).not.toHaveProperty('OPENAI_API_KEY');
    const filtered = await request(app.getHttpServer())
      .get(
        url(
          `/staff/orders?search=${marker}&paymentStatus=PAID&type=PICKUP&limit=1`,
        ),
      )
      .set(auth())
      .expect(200);
    expect(filtered.body.items.length).toBeLessThanOrEqual(1);
    const byNumber = await db.order.findUniqueOrThrow({
      where: { id: orderId },
    });
    const found = await request(app.getHttpServer())
      .get(url(`/staff/orders?search=%23${byNumber.orderNumber}`))
      .set(auth())
      .expect(200);
    expect(found.body.items.map((o: { id: string }) => o.id)).toContain(
      orderId,
    );
    const owned = await request(app.getHttpServer())
      .get(url(`/orders?search=%23${byNumber.orderNumber}`))
      .set({ Authorization: `Bearer ${outsiderToken}` })
      .expect(200);
    expect(owned.body.items).toEqual([]);
    await request(app.getHttpServer())
      .get(url('/staff/orders?from=2026-12-02&to=2026-12-01'))
      .set(auth())
      .expect(400);
  });

  it('revokes sessions on password change and logout', async () => {
    await request(app.getHttpServer())
      .post(url('/auth/password'))
      .set(auth())
      .send({ currentPassword: password, newPassword: `${password}-new` })
      .expect(200);
    await request(app.getHttpServer())
      .get(url('/auth/me'))
      .set(auth())
      .expect(401);
    const signedIn = await request(app.getHttpServer())
      .post(url('/auth/login'))
      .send({ identifier: email.toUpperCase(), password: `${password}-new` })
      .expect(200);
    token = signedIn.body.token;
    await request(app.getHttpServer())
      .post(url('/auth/logout'))
      .set(auth())
      .expect(200);
    await request(app.getHttpServer())
      .get(url('/auth/me'))
      .set(auth())
      .expect(401);
  });
});
