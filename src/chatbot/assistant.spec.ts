import { respond, type Meal } from './assistant.js';
const meal = (
  id: string,
  name: string,
  category: string,
  price: number,
  ingredients: string[],
  tags: string[] = [],
): Meal => ({
  id,
  name,
  price,
  currency: 'MAD',
  category: { slug: category },
  dietaryTags: tags,
  ingredients: ingredients.map((name) => ({
    ingredient: { name, isAllergen: /lait|amande|blé/i.test(name) },
  })),
});
const menu = [
  meal('chicken', 'Tajine poulet citron', 'tajines', 65, [
    'Poulet',
    'Citron',
    'Olives',
  ]),
  meal('beef', 'Tajine bœuf pruneaux', 'tajines', 85, ['Bœuf', 'Amandes']),
  meal(
    'vegetables',
    'Tajine légumes',
    'tajines',
    55,
    ['Carotte', 'Courgette'],
    ['VEGAN'],
  ),
  meal(
    'couscous',
    'Couscous légumes',
    'couscous',
    60,
    ['Semoule de blé', 'Carotte'],
    ['VEGAN'],
  ),
  meal(
    'orange',
    'Orange menthe',
    'desserts',
    22,
    ['Orange', 'Menthe'],
    ['VEGAN'],
  ),
  meal(
    'briouates',
    'Briouates amandes',
    'desserts',
    30,
    ['Amandes', 'Feuille de brick', 'Beurre'],
    ['VEGETARIAN'],
  ),
  meal(
    'cream',
    'Crème au lait',
    'desserts',
    25,
    ['Lait', 'Œuf'],
    ['VEGETARIAN'],
  ),
];
const faqs = [
  {
    id: 'hours',
    question: 'Quels sont les horaires d’ouverture ?',
    answer: '[Démonstration fictive] Tous les jours 12h–22h.',
  },
];
describe('grounded food companion', () => {
  it('does not recommend chicken when asked for a dish without it in Darija', () => {
    const result = respond('brit chi plat malh wmaykounch fih djaj', menu, faqs);
    expect(result.memory.avoid).toContain('poulet');
    expect(result.recommendations.length).toBeGreaterThan(0);
    expect(result.recommendations.map((item) => item.id)).not.toContain('chicken');
    const follow = respond('chi haja khra', menu, faqs, result.memory);
    expect(follow.recommendations.map((item) => item.id)).not.toContain('chicken');
  });
  it('answers an English hours question in Darija using the restaurant FAQ', () => {
    const result = respond('What time do you close?', menu, faqs);
    expect(result.answer).toContain('12h 7ta 22h');
    expect(result.sources.map((s) => s.id)).toEqual(['hours']);
  });
  it('understands the reported Arabizi sweet-and-savory request and remembers that taste', () => {
    const result = respond(
      'brit nakol chi haja malha w hlwa en meme temps',
      menu,
      faqs,
    );
    expect(result.locale).toBe('dar');
    expect(result.recommendations.map((r) => r.id)).toContain('beef');
    expect(result.memory.taste).toBe('sweet-savory');
    expect(result.answer).not.toContain('Je n’ai pas');
    const follow = respond('chi haja khra', menu, faqs, result.memory);
    expect(follow.recommendations.some((r) => r.id === 'chicken')).toBe(false);
  });
  it('handles cinnamon misspellings, pending answers and spice uncertainty without repeating the question', () => {
    const cinnamonMenu = [
      ...menu,
      meal('spiced', 'Tajine épicé', 'tajines', 50, ['Épices maison']),
    ];
    for (const phrase of [
      'je suis allergique en vers la canelle',
      '3ndi allergie men 9erfa',
    ]) {
      const first = respond(phrase, cinnamonMenu, faqs);
      expect(first.memory.allergies).toContain('cannelle');
      expect(first.memory.pendingAllergy).toBe(false);
      expect(first.answer).toContain('cannelle');
      expect(first.recommendations.some((r) => r.id === 'spiced')).toBe(false);
      const second = respond('la canelle', cinnamonMenu, faqs, first.memory);
      expect(second.memory.pendingAllergy).toBe(false);
      expect(second.answer).not.toContain('Chno smit');
    }
    const pending = respond('J’ai une allergie', menu, faqs);
    expect(
      respond('la canelle', menu, faqs, pending.memory).memory.allergies,
    ).toContain('cannelle');
  });
  it('acknowledges rare allergens by name and never loops after a clear ingredient answer', () => {
    const pending = respond('J’ai une allergie', menu, faqs);
    const rare = respond('le kiwi', menu, faqs, pending.memory);
    expect(rare.memory.allergies).toContain('kiwi');
    expect(rare.memory.pendingAllergy).toBe(false);
    expect(rare.answer).toContain('kiwi');
    expect(rare.recommendations).toEqual([]);
  });
  it('understands Arabic-script Darija food requests and Arabizi hours', () => {
    const food = respond('بغيت ناكل شي حاجة مالحة وحلوة', menu, faqs);
    expect(food.locale).toBe('ary');
    expect(food.recommendations.map((r) => r.id)).toContain('beef');
    expect(
      respond('fo9ach kat7ello w katseddo?', menu, faqs).sources.map(
        (s) => s.id,
      ),
    ).toContain('hours');
  });
  it('keeps allergies across turns and excludes conflicting desserts and extras', () => {
    const first = respond(
      'Je suis allergique aux amandes et au lait',
      menu,
      faqs,
    );
    const dessert = respond('Et un dessert ?', menu, faqs, first.memory);
    expect(dessert.memory.allergies).toEqual(
      expect.arrayContaining(['amandes', 'lait']),
    );
    expect(dessert.recommendations.map((m) => m.id)).toEqual(['orange']);
    expect(dessert.handoff).toBe(true);
    expect(dessert.answer).toContain('traces');
    const named = respond('Les briouates amandes ?', menu, faqs, first.memory);
    expect(named.answer).toContain('tbe3ed');
    expect(named.recommendations.some((m) => m.id === 'briouates')).toBe(false);
  });
  it('asks for the allergen and keeps that question active until clarified', () => {
    const first = respond('J’ai une allergie', menu, faqs);
    const unclear = respond('Un dessert', menu, faqs, first.memory);
    expect(unclear.recommendations).toEqual([]);
    const clarified = respond('Le lait', menu, faqs, unclear.memory);
    expect(clarified.memory.allergies).toContain('lait');
    const next = respond('Un dessert', menu, faqs, clarified.memory);
    expect(next.recommendations.some((m) => m.id === 'cream')).toBe(false);
    const another = respond(
      'J’ai aussi une allergie',
      menu,
      faqs,
      clarified.memory,
    );
    expect(
      respond('Un dessert', menu, faqs, another.memory).recommendations,
    ).toEqual([]);
  });

  it('handles unknown and mixed known/unknown allergens conservatively', () => {
    for (const question of [
      'Je suis allergique au kiwi',
      'Je suis allergique au lait et au kiwi',
    ]) {
      const first = respond(question, menu, faqs);
      const next = respond('Un dessert', menu, faqs, first.memory);
      expect(next.recommendations).toEqual([]);
      expect(next.handoff).toBe(true);
    }
  });
  it('does not infer an allergy from a negated declaration or remove an existing restriction', () => {
    expect(
      respond('Je ne suis pas allergique au lait', menu, faqs).memory.allergies,
    ).toEqual([]);
    expect(
      respond('not allergic to milk', menu, faqs, { allergies: ['lait'] })
        .memory.allergies,
    ).toEqual(['lait']);
  });
  it('filters gluten, unavailable items, diets and budgets, including combined extras', () => {
    const first = respond(
      'Un plat vegan sans gluten, budget 60 MAD',
      menu,
      faqs,
    );
    expect(first.recommendations.map((m) => m.id)).toEqual(['vegetables']);
    const dessert = respond('Un dessert', menu, faqs, first.memory);
    expect(dessert.recommendations.map((m) => m.id)).toEqual(['orange']);
    const hidden = respond(
      'Un plat',
      menu.map((m) => ({ ...m, isAvailable: false })),
      faqs,
    );
    expect(hidden.recommendations).toEqual([]);
  });
  it('does not reuse memory in a new conversation or perform order actions', () => {
    const constrained = respond('Je suis allergique au lait', menu, faqs);
    expect(constrained.memory.allergies).toContain('lait');
    expect(
      respond('Un dessert', menu, faqs).recommendations.some(
        (m) => m.id === 'cream',
      ),
    ).toBe(true);
    expect(
      respond('Ajoute le tajine au panier', menu, faqs).recommendations,
    ).toEqual([]);
  });
  it('shows declared ingredients and guides an undecided customer', () => {
    expect(
      respond('Que contient le tajine poulet ?', menu, faqs).answer,
    ).toContain('Olives');
    expect(
      respond('Aide-moi à choisir un plat', menu, faqs).recommendations.length,
    ).toBeGreaterThan(0);
    expect(respond('Bonjour', menu, faqs).answer).toContain('Salam');
    expect(respond('Qui a gagné le match ?', menu, faqs).sources).toEqual([]);
  });
});
