import assert from 'node:assert/strict';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { VectorSearchService } from '../dist/database/vector-search.service.js';
import { randomUUID } from 'node:crypto';
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const rollback = new Error('rollback successful smoke test');
try {
  const tables =
    await db.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  for (const name of [
    'menu_categories',
    'menu_items',
    'ingredients',
    'menu_item_ingredients',
    'users',
    'orders',
    'order_items',
    'faqs',
    'chatbot_conversations',
    'chatbot_messages',
    'knowledge_chunks',
  ]) {
    assert(
      tables.some((t) => t.tablename === name),
      `Missing ${name}`,
    );
  }
  const extension =
    await db.$queryRaw`SELECT extversion FROM pg_extension WHERE extname = 'vector'`;
  assert.equal(extension.length, 1);
  const indexes =
    await db.$queryRaw`SELECT indexdef FROM pg_indexes WHERE indexname = 'knowledge_chunks_embedding_hnsw_idx'`;
  assert.match(indexes[0].indexdef, /hnsw/);
  try {
    await db.$transaction(
      async (tx) => {
        const key = randomUUID();
        const category = await tx.menuCategory.create({
          data: { name: 'Smoke test', slug: key },
        });
        const item = await tx.menuItem.create({
          data: {
            categoryId: category.id,
            name: 'Smoke test',
            slug: key,
            price: '25.00',
          },
        });
        const ingredient = await tx.ingredient.create({ data: { name: key } });
        await tx.menuItemIngredient.create({
          data: {
            menuItemId: item.id,
            ingredientId: ingredient.id,
            quantity: '1',
            unit: 'g',
          },
        });
        const user = await tx.user.create({
          data: { name: 'Smoke test', email: `${key}@example.invalid` },
        });
        const order = await tx.order.create({
          data: {
            userId: user.id,
            customerName: user.name,
            customerPhone: '+212000000000',
            subtotal: '50',
            total: '50',
            items: {
              create: {
                menuItemId: item.id,
                itemName: item.name,
                quantity: 2,
                unitPrice: '25',
                lineTotal: '50',
              },
            },
          },
          include: { items: true },
        });
        assert.equal(order.items.length, 1);
        const faq = await tx.faq.create({
          data: {
            question: 'Smoke test?',
            answer: 'Smoke test.',
            isPublished: true,
          },
        });
        const conversation = await tx.chatbotConversation.create({
          data: {
            userId: user.id,
            messages: { create: { role: 'USER', content: 'Smoke test' } },
          },
          include: { messages: true },
        });
        assert.equal(conversation.messages.length, 1);
        const chunk = await tx.knowledgeChunk.create({
          data: {
            sourceType: 'FAQ',
            sourceKey: faq.id,
            faqId: faq.id,
            content: key,
          },
        });
        const vector = Array(1536).fill(0);
        vector[0] = 1;
        const service = new VectorSearchService(tx);
        await service.setEmbedding(chunk.id, key, vector, 'smoke-test');
        const matches = await service.search(vector, 'smoke-test');
        assert.equal(matches[0].id, chunk.id);
        assert(Math.abs(matches[0].similarity - 1) < 0.000001);
        assert.equal((await service.search(vector, 'other-model')).length, 0);
        await tx.faq.update({
          where: { id: faq.id },
          data: { isPublished: false },
        });
        assert.equal((await service.search(vector, 'smoke-test')).length, 0);
        await tx.knowledgeChunk.update({
          where: { id: chunk.id },
          data: { content: 'Changed' },
        });
        const [row] =
          await tx.$queryRaw`SELECT embedding IS NULL AS cleared FROM knowledge_chunks WHERE id = ${chunk.id}::uuid`;
        assert.equal(row.cleared, true);
        await assert.rejects(
          () => service.setEmbedding(chunk.id, key, vector, 'smoke-test'),
          /content has changed/,
        );
        await tx.user.delete({ where: { id: user.id } });
        assert.equal(
          (await tx.order.findUniqueOrThrow({ where: { id: order.id } }))
            .userId,
          null,
        );
        await tx.faq.delete({ where: { id: faq.id } });
        assert.equal(
          await tx.knowledgeChunk.count({ where: { id: chunk.id } }),
          0,
        );
        // A savepoint lets us test rejection without aborting the whole transaction.
        await tx.$executeRawUnsafe('SAVEPOINT invalid_price');
        await assert.rejects(() =>
          tx.menuItem.update({ where: { id: item.id }, data: { price: '-1' } }),
        );
        await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT invalid_price');
        await tx.$executeRawUnsafe('SAVEPOINT invalid_total');
        await assert.rejects(() =>
          tx.order.update({ where: { id: order.id }, data: { total: '1' } }),
        );
        await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT invalid_total');
        throw rollback;
      },
      { timeout: 20000 },
    );
  } catch (error) {
    if (error !== rollback) throw error;
  }
  console.log(
    'PASS: all 11 tables, pgvector/HNSW, relational writes, cosine search, model filtering, publication filtering, embedding invalidation, deletion rules, and amount constraints. Smoke data rolled back.',
  );
} finally {
  await db.$disconnect();
}
