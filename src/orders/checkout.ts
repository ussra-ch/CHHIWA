import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type {
  MenuItem,
  MenuItemIngredient,
  Ingredient,
} from '../generated/prisma/client.js';
import type { BasketDto } from './orders.dto.js';

export function deliveryConfig() {
  const cities = (process.env.DELIVERY_CITIES ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  const fee = process.env.DELIVERY_FEE_MAD;
  const enabled = process.env.DELIVERY_ENABLED === 'true';
  if (enabled && (!cities.length || !fee || !/^\d{1,4}\.\d{2}$/.test(fee))) {
    throw new ServiceUnavailableException(
      'Delivery configuration is incomplete',
    );
  }
  return { enabled, cities, fee: enabled ? fee! : '0.00' };
}

export type PriceItem = MenuItem & {
  category: { isActive: boolean };
  ingredients: (MenuItemIngredient & { ingredient: Ingredient })[];
};

export function priceBasket(input: BasketDto, menu: PriceItem[]) {
  const config = deliveryConfig();
  if (input.type === 'DELIVERY') {
    if (!config.enabled)
      throw new BadRequestException('Delivery is not currently available');
    if (
      !input.deliveryAddress ||
      !config.cities.some(
        (city) =>
          city.toLowerCase() === input.deliveryAddress!.city.toLowerCase(),
      )
    ) {
      throw new BadRequestException(
        'Delivery address is outside the configured service area',
      );
    }
  } else if (input.deliveryAddress)
    throw new BadRequestException(
      'Delivery address is only accepted for delivery orders',
    );
  const index = new Map(menu.map((item) => [item.id, item]));
  const items = input.items.map((requested) => {
    const item = index.get(requested.menuItemId);
    if (!item || !item.isAvailable || !item.category.isActive)
      throw new ConflictException('A selected dish is unavailable');
    if (item.currency !== 'MAD')
      throw new BadRequestException('Mixed or unsupported currencies');
    const excluded = (requested.excludedIngredientIds ?? []).map((id) => {
      const ingredient = item.ingredients.find(
        (link) => link.ingredientId === id,
      );
      if (!ingredient?.isOptional)
        throw new BadRequestException(
          'Only optional ingredients can be removed',
        );
      return ingredient.ingredient.name;
    });
    const notes = [
      excluded.length ? `Without: ${excluded.join(', ')}` : '',
      requested.notes,
    ]
      .filter(Boolean)
      .join('\n');
    return {
      menuItemId: item.id,
      itemName: item.name,
      quantity: requested.quantity,
      unitPrice: item.price,
      lineTotal: item.price.mul(requested.quantity),
      notes: notes || null,
    };
  });
  const subtotal = items.reduce(
    (sum, item) => sum.add(item.lineTotal),
    new Prisma.Decimal(0),
  );
  const deliveryFee = new Prisma.Decimal(
    input.type === 'DELIVERY' ? config.fee : 0,
  );
  const total = subtotal.add(deliveryFee);
  if (total.gt('9999999999.99'))
    throw new BadRequestException('Order total exceeds the supported amount');
  return {
    items,
    currency: 'MAD',
    subtotal,
    deliveryFee,
    discount: new Prisma.Decimal(0),
    total,
  };
}
