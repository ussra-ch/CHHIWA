import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type {
  CategoryDto,
  FaqDto,
  IngredientDto,
  MenuItemDto,
  MenuQueryDto,
} from './catalog.dto.js';
import type { PaginationDto } from '../common/dto.js';

export const itemInclude = {
  category: true,
  ingredients: { include: { ingredient: true } },
} as const;

@Injectable()
export class CatalogService {
  constructor(private readonly db: DatabaseService) {}

  categories(staff = false) {
    return this.db.menuCategory.findMany({
      where: staff ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  async items(query: MenuQueryDto, staff = false) {
    const where: Prisma.MenuItemWhereInput = {
      ...(staff ? {} : { isAvailable: true, category: { isActive: true } }),
      categoryId: query.categoryId,
      ...(query.vegetarian === 'true'
        ? {
            OR: [
              { dietaryTags: { has: 'VEGETARIAN' } },
              { dietaryTags: { has: 'VEGAN' } },
            ],
          }
        : {}),
      ...(query.vegetarian === 'false'
        ? { NOT: { dietaryTags: { hasSome: ['VEGETARIAN', 'VEGAN'] } } }
        : {}),
      ...(query.search
        ? {
            AND: [
              {
                OR: [
                  { name: { contains: query.search, mode: 'insensitive' } },
                  {
                    description: {
                      contains: query.search,
                      mode: 'insensitive',
                    },
                  },
                  {
                    ingredients: {
                      some: {
                        ingredient: {
                          name: { contains: query.search, mode: 'insensitive' },
                        },
                      },
                    },
                  },
                ],
              },
            ],
          }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.menuItem.findMany({
        where,
        include: itemInclude,
        skip: query.offset,
        take: query.limit,
        orderBy: [
          { category: { sortOrder: 'asc' } },
          { name: 'asc' },
          { id: 'asc' },
        ],
      }),
      this.db.menuItem.count({ where }),
    ]);
    return { items, total, offset: query.offset, limit: query.limit };
  }

  async item(id: string, staff = false) {
    const item = await this.db.menuItem.findFirst({
      where: {
        id,
        ...(staff ? {} : { isAvailable: true, category: { isActive: true } }),
      },
      include: itemInclude,
    });
    if (!item) throw new NotFoundException('Dish not found');
    return item;
  }

  saveCategory(body: CategoryDto, id?: string) {
    return id
      ? this.db.menuCategory.update({ where: { id }, data: body })
      : this.db.menuCategory.create({ data: body });
  }
  ingredients() {
    return this.db.ingredient.findMany({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 1000,
    });
  }
  saveIngredient(body: IngredientDto, id?: string) {
    return id
      ? this.db.ingredient.update({ where: { id }, data: body })
      : this.db.ingredient.create({ data: body });
  }
  async saveItem(body: MenuItemDto, id?: string) {
    for (const ingredient of body.ingredients) {
      if (
        ingredient.quantity !== undefined &&
        new Prisma.Decimal(ingredient.quantity).lte(0)
      )
        throw new BadRequestException('Ingredient quantities must be positive');
    }
    const { ingredients, ...data } = body;
    return this.db.$transaction(async (tx) => {
      const item = id
        ? await tx.menuItem.update({ where: { id }, data })
        : await tx.menuItem.create({ data });
      await tx.menuItemIngredient.deleteMany({
        where: { menuItemId: item.id },
      });
      if (ingredients.length)
        await tx.menuItemIngredient.createMany({
          data: ingredients.map((i) => ({
            ingredientId: i.ingredientId,
            quantity: i.quantity,
            unit: i.unit,
            isOptional: i.isOptional,
            menuItemId: item.id,
          })),
        });
      return tx.menuItem.findUniqueOrThrow({
        where: { id: item.id },
        include: itemInclude,
      });
    });
  }
  availability(id: string, isAvailable: boolean) {
    return this.db.menuItem.update({ where: { id }, data: { isAvailable } });
  }
  faqs(locale: string) {
    return this.db.faq.findMany({
      where: { locale, isPublished: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      take: 100,
    });
  }
  async staffFaqs(query: PaginationDto) {
    const [items, total] = await this.db.$transaction([
      this.db.faq.findMany({
        skip: query.offset,
        take: query.limit,
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
      this.db.faq.count(),
    ]);
    return { items, total, offset: query.offset, limit: query.limit };
  }
  saveFaq(body: FaqDto, id?: string) {
    return id
      ? this.db.faq.update({ where: { id }, data: body })
      : this.db.faq.create({ data: body });
  }
}
