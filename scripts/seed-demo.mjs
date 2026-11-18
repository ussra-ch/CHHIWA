import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
const imageUrls = JSON.parse(
  readFileSync(new URL('./demo-menu-images.json', import.meta.url), 'utf8'),
);

// Stable IDs make reruns additive without overwriting staff changes.
const id = (key) => {
  const hash = createHash('sha256')
    .update(`chhiwa-demo-v1:${key}`)
    .digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};
const categories = [
  ['tajines', 'Tajines', 'Nos petits plats mijotés.'],
  ['couscous', 'Couscous', 'Semoule et légumes généreux.'],
  ['entrees', 'Entrées', 'À partager ou à savourer seul.'],
  ['grillades', 'Grillades', 'Brochettes et accompagnements.'],
  ['desserts', 'Desserts', 'Une petite touche sucrée.'],
  ['boissons', 'Boissons', 'Fraîcheur et thé à la menthe.'],
];
const ingredients = [
  'Poulet',
  'Bœuf',
  'Agneau',
  'Pois chiches',
  'Carotte',
  'Courgette',
  'Pomme de terre',
  'Oignon',
  'Tomate',
  'Aubergine',
  'Poivron',
  'Olives',
  'Citron confit',
  'Pruneaux',
  'Abricots secs',
  'Orange',
  'Citron',
  'Menthe',
  'Coriandre',
  'Persil',
  'Huile d’olive',
  'Épices maison',
  'Sucre',
  'Thé vert',
  'Eau gazeuse',
  'Miel',
  'Semoule de blé',
  'Feuille de brick (blé)',
  'Amandes',
  'Sésame',
  'Lait',
  'Beurre',
  'Œuf',
];
const allergens = new Set([
  'Semoule de blé',
  'Feuille de brick (blé)',
  'Amandes',
  'Sésame',
  'Lait',
  'Beurre',
  'Œuf',
]);
// slug, category, name, MAD, minutes, tags, description, ingredients, exact image
const meals = [
  [
    'tajine-poulet-citron',
    'tajines',
    'Tajine poulet citron',
    65,
    25,
    [],
    'Poulet mijoté au citron confit et aux olives.',
    [
      'Poulet',
      'Citron confit',
      'Olives',
      'Oignon',
      'Épices maison',
      'Coriandre',
    ],
    'tajine',
  ],
  [
    'tajine-boeuf-pruneaux',
    'tajines',
    'Tajine bœuf aux pruneaux',
    85,
    30,
    [],
    'Bœuf fondant, pruneaux et amandes.',
    ['Bœuf', 'Pruneaux', 'Amandes', 'Oignon', 'Épices maison'],
    null,
  ],
  [
    'tajine-legumes',
    'tajines',
    'Tajine du jardin',
    55,
    25,
    ['VEGETARIAN', 'VEGAN'],
    'Carottes, courgettes et pommes de terre aux épices douces.',
    [
      'Carotte',
      'Courgette',
      'Pomme de terre',
      'Tomate',
      'Huile d’olive',
      'Épices maison',
    ],
    null,
  ],
  [
    'tajine-agneau-abricots',
    'tajines',
    'Tajine agneau abricots',
    95,
    30,
    [],
    'Agneau mijoté, abricots secs et sésame.',
    ['Agneau', 'Abricots secs', 'Sésame', 'Oignon', 'Épices maison'],
    null,
  ],
  [
    'couscous-poulet',
    'couscous',
    'Couscous au poulet',
    70,
    25,
    [],
    'Semoule de blé, poulet et légumes de saison.',
    [
      'Semoule de blé',
      'Poulet',
      'Carotte',
      'Courgette',
      'Pois chiches',
      'Épices maison',
    ],
    'couscous',
  ],
  [
    'couscous-legumes',
    'couscous',
    'Couscous végétal',
    60,
    25,
    ['VEGETARIAN', 'VEGAN'],
    'Semoule, pois chiches et légumes, sans bouillon animal.',
    [
      'Semoule de blé',
      'Pois chiches',
      'Carotte',
      'Courgette',
      'Huile d’olive',
      'Épices maison',
    ],
    null,
  ],
  [
    'couscous-boeuf',
    'couscous',
    'Couscous au bœuf',
    80,
    30,
    [],
    'Semoule de blé et bœuf avec légumes fondants.',
    ['Semoule de blé', 'Bœuf', 'Carotte', 'Courgette', 'Pois chiches'],
    null,
  ],
  [
    'briouates-legumes',
    'entrees',
    'Briouates aux légumes',
    35,
    15,
    ['VEGETARIAN', 'VEGAN'],
    'Trois triangles croustillants aux légumes.',
    [
      'Feuille de brick (blé)',
      'Carotte',
      'Courgette',
      'Huile d’olive',
      'Épices maison',
    ],
    'briouates',
  ],
  [
    'zaalouk',
    'entrees',
    'Zaalouk',
    25,
    10,
    ['VEGETARIAN', 'VEGAN'],
    'Aubergines et tomates confites, servi sans pain.',
    ['Aubergine', 'Tomate', 'Huile d’olive', 'Persil', 'Épices maison'],
    null,
  ],
  [
    'taktouka',
    'entrees',
    'Taktouka',
    25,
    10,
    ['VEGETARIAN', 'VEGAN'],
    'Poivrons grillés et tomates, servi sans pain.',
    ['Poivron', 'Tomate', 'Huile d’olive', 'Épices maison'],
    null,
  ],
  [
    'salade-marocaine',
    'entrees',
    'Salade marocaine',
    28,
    10,
    ['VEGETARIAN', 'VEGAN'],
    'Tomates, poivrons, oignons et persil.',
    ['Tomate', 'Poivron', 'Oignon', 'Persil', 'Huile d’olive'],
    null,
  ],
  [
    'brochettes-poulet',
    'grillades',
    'Brochettes de poulet',
    65,
    20,
    [],
    'Poulet mariné, pommes de terre et salade de tomates.',
    ['Poulet', 'Pomme de terre', 'Tomate', 'Oignon', 'Épices maison'],
    null,
  ],
  [
    'kefta-grillee',
    'grillades',
    'Kefta grillée',
    70,
    20,
    [],
    'Bœuf haché aux herbes, pommes de terre et tomates.',
    ['Bœuf', 'Persil', 'Oignon', 'Pomme de terre', 'Tomate', 'Épices maison'],
    null,
  ],
  [
    'orange-menthe',
    'desserts',
    'Orange et menthe',
    22,
    5,
    ['VEGETARIAN', 'VEGAN'],
    'Quartiers d’orange fraîche et feuilles de menthe.',
    ['Orange', 'Menthe'],
    null,
  ],
  [
    'briouates-amandes',
    'desserts',
    'Briouates aux amandes',
    30,
    10,
    ['VEGETARIAN'],
    'Trois douceurs aux amandes et au miel.',
    ['Feuille de brick (blé)', 'Amandes', 'Miel', 'Beurre'],
    null,
  ],
  [
    'creme-lait',
    'desserts',
    'Crème au lait',
    25,
    5,
    ['VEGETARIAN'],
    'Petite crème maison au lait et à l’œuf.',
    ['Lait', 'Œuf', 'Sucre'],
    null,
  ],
  [
    'the-menthe',
    'boissons',
    'Thé à la menthe',
    18,
    5,
    ['VEGETARIAN', 'VEGAN'],
    'Thé vert à la menthe fraîche, sucre servi à part.',
    ['Thé vert', 'Menthe', 'Sucre'],
    null,
  ],
  [
    'jus-orange',
    'boissons',
    'Jus d’orange',
    22,
    5,
    ['VEGETARIAN', 'VEGAN'],
    'Un verre d’orange pressée, sans sucre ajouté.',
    ['Orange'],
    null,
  ],
  [
    'citronnade',
    'boissons',
    'Citronnade maison',
    20,
    5,
    ['VEGETARIAN', 'VEGAN'],
    'Citron, menthe et une touche de sucre.',
    ['Citron', 'Menthe', 'Sucre'],
    null,
  ],
  [
    'eau-gazeuse',
    'boissons',
    'Eau gazeuse',
    15,
    2,
    ['VEGETARIAN', 'VEGAN'],
    'Une petite bouteille de 33 cl.',
    ['Eau gazeuse'],
    null,
  ],
];
const faqs = [
  [
    'demo',
    'Ces informations sont-elles réelles ?',
    'CHHIWA est un restaurant fictif de démonstration. Les plats, prix et informations sont des exemples de développement, pas une offre commerciale réelle.',
  ],
  [
    'horaires',
    'Quels sont les horaires d’ouverture ?',
    'Horaires fictifs : tous les jours de 12 h à 22 h, heure de Casablanca. Aucun service réel n’est assuré.',
  ],
  [
    'adresse',
    'Où se trouve le restaurant ?',
    'Adresse fictive : 12 rue du Soleil, Casablanca. Ne vous déplacez pas à cette adresse : ce restaurant est une démonstration.',
  ],
  [
    'contact',
    'Comment contacter CHHIWA ?',
    'Contact fictif : bonjour@chhiwa.example. Cette adresse ne reçoit pas de messages. Le formulaire de contact et l’envoi d’e-mails ne sont pas encore activés.',
  ],
  [
    'paiement',
    'Quels moyens de paiement acceptez-vous ?',
    'Dans cette application de développement, seul le paiement en espèces est proposé. Aucun paiement bancaire en ligne n’est traité.',
  ],
  [
    'livraison',
    'La livraison est-elle disponible ?',
    'La livraison est désactivée dans la configuration locale initiale. Les modes prévus sont à emporter et sur place. Les options affichées au paiement restent la référence.',
  ],
  [
    'allergenes',
    'Comment vérifier les allergènes ?',
    'Les fiches de démonstration indiquent notamment blé, lait, œuf, amandes et sésame. La liste est fictive et ne garantit aucune sécurité alimentaire. En cas d’allergie, demander une vérification humaine avant de commander ; aucune absence de traces ou contamination croisée n’est garantie.',
  ],
  [
    'vegetarien',
    'Quels plats sont végétariens ou vegan ?',
    'Le tajine du jardin, le couscous végétal, les briouates aux légumes, le zaalouk, la taktouka, la salade marocaine et l’orange à la menthe sont étiquetés vegan dans ce menu fictif. Vérifiez les ingrédients de chaque fiche.',
  ],
  [
    'retrait',
    'Combien de temps faut-il pour préparer une commande ?',
    'Les fiches affichent des estimations fictives de 2 à 30 minutes par article. Le délai total n’est pas garanti et dépendrait de la cuisine. Consultez le statut de la commande.',
  ],
  [
    'personnaliser',
    'Puis-je retirer des ingrédients ?',
    'Le panier permet de retirer uniquement les ingrédients marqués optionnels, comme certaines garnitures. Une note ne change pas automatiquement la recette et ne garantit pas l’absence d’un allergène.',
  ],
  [
    'suivi',
    'Comment suivre ma commande ?',
    'Après validation, ouvrez le suivi de commande. Un client connecté retrouve ses commandes dans son compte. Un invité doit conserver le même navigateur et sa session pour accéder au suivi privé.',
  ],
  [
    'annulation',
    'Puis-je annuler ma commande ?',
    'Une commande impayée peut être annulée tant qu’elle est en attente ou confirmée. L’annulation n’est plus proposée une fois la préparation commencée.',
  ],
  [
    'prix',
    'Les prix sont-ils en dirhams ?',
    'Oui, les prix fictifs sont en MAD, dirhams marocains. Le serveur recalcule le total au paiement ; le récapitulatif de commande fait référence.',
  ],
  [
    'chatbot',
    'Que peut faire le chatbot ?',
    'Le chatbot recherche les plats et les FAQ publiés. Il peut citer ses sources mais ne passe pas de commande, ne modifie pas le panier et ne garantit pas la sécurité alimentaire.',
  ],
];

const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
  }),
});
try {
  const result = await db.$transaction(
    async (tx) => {
      // Serialize seed runs; no truncation, user creation or order changes.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(62814527)`;
      const cats = new Map();
      for (const [index, [slug, name, description]] of categories.entries()) {
        const row = await tx.menuCategory.upsert({
          where: { slug },
          update: {},
          create: {
            id: id(`category:${slug}`),
            slug,
            name,
            description: `${description} Menu fictif de démonstration.`,
            sortOrder: index,
          },
        });
        cats.set(slug, row.id);
      }
      const items = new Map();
      for (const name of ingredients) {
        const row = await tx.ingredient.upsert({
          where: { name },
          update: {},
          create: {
            id: id(`ingredient:${name}`),
            name,
            isAllergen: allergens.has(name),
            description:
              'Ingrédient de recette fictive. À vérifier avant tout usage réel.',
          },
        });
        items.set(name, row.id);
      }
      let created = 0;
      let picturesAdded = 0;
      for (const [
        slug,
        category,
        name,
        price,
        preparationMinutes,
        dietaryTags,
        description,
        recipe,
        image,
      ] of meals) {
        const existing = await tx.menuItem.findUnique({ where: { slug } });
        if (existing) {
          // Add a missing picture without replacing staff-managed photos or recipes.
          if (imageUrls[slug])
            picturesAdded += (
              await tx.menuItem.updateMany({
                where: { id: existing.id, imageUrl: null },
                data: { imageUrl: imageUrls[slug] },
              })
            ).count;
          continue;
        }
        await tx.menuItem.create({
          data: {
            id: id(`meal:${slug}`),
            slug,
            name,
            categoryId: cats.get(category),
            price,
            currency: 'MAD',
            preparationMinutes,
            dietaryTags,
            description: `${description} Recette et prix fictifs de démonstration.`,
            imageUrl:
              imageUrls[slug] || (image ? `/assets/${image}.png` : null),
            ingredients: {
              create: recipe.map((ingredient) => ({
                ingredientId: items.get(ingredient),
                isOptional: [
                  'Coriandre',
                  'Persil',
                  'Olives',
                  'Sucre',
                  'Menthe',
                ].includes(ingredient),
              })),
            },
          },
        });
        created++;
      }
      for (const [index, [key, question, answer]] of faqs.entries()) {
        await tx.faq.upsert({
          where: { id: id(`faq:${key}`) },
          update: {},
          create: {
            id: id(`faq:${key}`),
            question,
            answer: `[Démonstration fictive] ${answer}`,
            locale: 'fr',
            isPublished: true,
            sortOrder: index,
          },
        });
      }
      const menu = await tx.menuItem.findMany({
        where: { slug: { in: meals.map((m) => m[0]) } },
        include: { ingredients: true },
      });
      assert.equal(menu.length, meals.length);
      assert(
        menu.every((m) => Number(m.price) > 0 && m.ingredients.length > 0),
      );
      assert.equal(
        await tx.faq.count({
          where: { id: { in: faqs.map(([key]) => id(`faq:${key}`)) } },
        }),
        faqs.length,
      );
      return {
        createdMeals: created,
        picturesAdded,
        catalogMeals: meals.length,
        categories: categories.length,
        ingredients: ingredients.length,
        publishedFaqs: faqs.length,
      };
    },
    { timeout: 60000 },
  );
  console.log(
    JSON.stringify(
      { ...result, fictional: true, existingRecordsPreserved: true },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(
    `Demo seed failed (${error.code ?? error.name}). Check PostgreSQL availability and migrations; the seed transaction was not committed.`,
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
