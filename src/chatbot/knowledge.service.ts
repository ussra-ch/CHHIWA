import { BadRequestException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { itemInclude } from '../catalog/catalog.service.js';
import type { Source } from './ai.service.js';
import type { KnowledgeSyncDto } from './chatbot.dto.js';

export function keywords(text: string) {
  const stop = new Set([
    'avec',
    'dans',
    'pour',
    'vous',
    'nous',
    'quel',
    'quelle',
    'what',
    'that',
    'this',
    'have',
    'your',
    'avec',
    'comme',
  ]);
  return [
    ...new Set(
      text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .match(/[\p{L}\p{N}]{3,}/gu) ?? [],
    ),
  ]
    .filter((word) => !stop.has(word))
    .slice(0, 12);
}

@Injectable()
export class KnowledgeService {
  constructor(private readonly db: DatabaseService) {}

  async assistantContext(locale: string) {
    const [menu, faqs] = await Promise.all([
      this.db.menuItem.findMany({
        where: { isAvailable: true, category: { isActive: true } },
        include: itemInclude,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: 500,
      }),
      this.db.faq.findMany({
        where: {
          isPublished: true,
          locale: { in: [...new Set([locale, 'fr'])] },
        },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        take: 200,
      }),
    ]);
    return {
      menu: menu.map((item) => ({ ...item, price: item.price.toFixed(2) })),
      faqs: faqs.sort(
        (a, b) => Number(b.locale === locale) - Number(a.locale === locale),
      ),
    };
  }

  async retrieve(question: string, locale: string): Promise<Source[]> {
    const terms = keywords(question);
    if (!terms.length) return [];
    const [menu, faqs] = await Promise.all([
      this.db.menuItem.findMany({
        where: {
          isAvailable: true,
          category: { isActive: true },
          OR: terms.flatMap((term) => [
            { name: { contains: term, mode: 'insensitive' as const } },
            { description: { contains: term, mode: 'insensitive' as const } },
            ...(/vegetari|vegan/.test(term)
              ? [{ dietaryTags: { hasSome: ['VEGETARIAN', 'VEGAN'] } }]
              : []),
            {
              ingredients: {
                some: {
                  ingredient: {
                    name: { contains: term, mode: 'insensitive' as const },
                  },
                },
              },
            },
          ]),
        },
        include: itemInclude,
        take: 10,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      this.db.faq.findMany({
        where: {
          isPublished: true,
          locale,
          OR: terms.flatMap((term) => [
            { question: { contains: term, mode: 'insensitive' as const } },
            { answer: { contains: term, mode: 'insensitive' as const } },
          ]),
        },
        take: 10,
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
    ]);
    const sources: Source[] = [
      ...menu.map((item) => ({
        id: item.id,
        type: 'MENU_ITEM',
        title: item.name,
        content: `${item.name}. ${item.description ?? ''}\n${item.price.toFixed(2)} ${item.currency}\nIngredients: ${item.ingredients.map((i) => `${i.ingredient.name}${i.ingredient.isAllergen ? ' (allergen)' : ''}`).join(', ')}\nDietary tags explicitly set by staff: ${item.dietaryTags.join(', ') || 'none'}`,
        href: `/menu/items/${item.id}`,
      })),
      ...faqs.map((faq) => ({
        id: faq.id,
        type: 'FAQ',
        title: faq.question,
        content: `${faq.question}\n${faq.answer}`,
        href: `/faqs#${faq.id}`,
      })),
    ];
    return sources
      .sort((a, b) => {
        const score = (source: Source) =>
          terms.reduce(
            (n, term) => n + (keywords(source.content).includes(term) ? 1 : 0),
            0,
          );
        return score(b) - score(a);
      })
      .slice(0, 5);
  }

  async synchronize(input: KnowledgeSyncDto) {
    // Live menu/FAQ retrieval stays authoritative even while chunk sync is pending.
    // No embeddings are fabricated and no paid embedding calls happen implicitly.
    return this.db.$transaction(
      async (tx) => {
        const menu = await tx.menuItem.findMany({
          where: { id: { in: input.menuItemIds } },
          include: itemInclude,
        });
        const faqs = await tx.faq.findMany({
          where: { id: { in: input.faqIds } },
        });
        if (
          menu.length !== input.menuItemIds.length ||
          faqs.length !== input.faqIds.length
        )
          throw new BadRequestException('One or more source IDs do not exist');
        for (const item of menu) {
          const content = `${item.name}\n${item.description ?? ''}\n${item.price.toFixed(2)} ${item.currency}\n${item.ingredients.map((i) => i.ingredient.name).join(', ')}\n${item.dietaryTags.join(', ')}`;
          await tx.knowledgeChunk.upsert({
            where: {
              sourceType_sourceKey_locale_chunkIndex: {
                sourceType: 'MENU_ITEM',
                sourceKey: item.id,
                locale: 'fr',
                chunkIndex: 0,
              },
            },
            create: {
              sourceType: 'MENU_ITEM',
              sourceKey: item.id,
              menuItemId: item.id,
              content,
              locale: 'fr',
            },
            update: { content },
          });
        }
        for (const faq of faqs) {
          const content = `${faq.question}\n${faq.answer}`;
          await tx.knowledgeChunk.upsert({
            where: {
              sourceType_sourceKey_locale_chunkIndex: {
                sourceType: 'FAQ',
                sourceKey: faq.id,
                locale: faq.locale,
                chunkIndex: 0,
              },
            },
            create: {
              sourceType: 'FAQ',
              sourceKey: faq.id,
              faqId: faq.id,
              content,
              locale: faq.locale,
            },
            update: { content },
          });
        }
        return {
          synchronized: menu.length + faqs.length,
          embeddingsGenerated: false,
        };
      },
      { timeout: 30000 },
    );
  }
}
