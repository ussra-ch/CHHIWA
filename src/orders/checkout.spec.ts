import { randomUUID } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { priceBasket, type PriceItem } from './checkout.js';

describe('checkout pricing', () => {
  afterEach(() => vi.unstubAllEnvs());
  const id = randomUUID();
  const ingredientId = randomUUID();
  const dish = {
    id,
    name: 'Test dish',
    price: new Prisma.Decimal('0.10'),
    currency: 'MAD',
    isAvailable: true,
    category: { isActive: true },
    ingredients: [
      { ingredientId, isOptional: true, ingredient: { name: 'Olives' } },
    ],
  } as PriceItem;
  const basket = {
    type: 'PICKUP' as const,
    items: [{ menuItemId: id, quantity: 3 }],
  };
  it('uses exact decimal arithmetic and snapshots optional exclusions', () => {
    const result = priceBasket(
      {
        ...basket,
        items: [
          {
            menuItemId: id,
            quantity: 3,
            excludedIngredientIds: [ingredientId],
          },
        ],
      },
      [dish],
    );
    expect(result.total.toFixed(2)).toBe('0.30');
    expect(result.items[0].notes).toBe('Without: Olives');
  });
  it('rejects missing, unavailable or inactive-category dishes', () => {
    expect(() => priceBasket(basket, [])).toThrow('unavailable');
    expect(() =>
      priceBasket(basket, [{ ...dish, isAvailable: false }]),
    ).toThrow('unavailable');
    expect(() =>
      priceBasket(basket, [{ ...dish, category: { isActive: false } }]),
    ).toThrow('unavailable');
  });
  it('rejects arbitrary ingredient removal and unsupported currencies', () => {
    expect(() =>
      priceBasket(
        {
          ...basket,
          items: [
            { ...basket.items[0], excludedIngredientIds: [randomUUID()] },
          ],
        },
        [dish],
      ),
    ).toThrow('optional');
    expect(() => priceBasket(basket, [{ ...dish, currency: 'EUR' }])).toThrow(
      'currencies',
    );
  });
  it('requires explicit delivery configuration and a supported city', () => {
    vi.stubEnv('DELIVERY_ENABLED', 'false');
    expect(() => priceBasket({ ...basket, type: 'DELIVERY' }, [dish])).toThrow(
      'not currently available',
    );
    vi.stubEnv('DELIVERY_ENABLED', 'true');
    vi.stubEnv('DELIVERY_CITIES', 'Casablanca');
    vi.stubEnv('DELIVERY_FEE_MAD', '15.00');
    expect(() =>
      priceBasket(
        {
          ...basket,
          type: 'DELIVERY',
          deliveryAddress: { city: 'Rabat', street: 'Test street' },
        },
        [dish],
      ),
    ).toThrow('outside');
    expect(
      priceBasket(
        {
          ...basket,
          type: 'DELIVERY',
          deliveryAddress: { city: 'casablanca', street: 'Test street' },
        },
        [dish],
      ).total.toFixed(2),
    ).toBe('15.30');
  });
});
