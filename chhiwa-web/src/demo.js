export const categories = [
  { id: "demo-tajines", name: "Tajines" },
  { id: "demo-couscous", name: "Couscous" },
  { id: "demo-snacks", name: "Petites faims" },
];
export const items = [
  {
    id: "demo-tajine",
    name: "Tajine citron & olives",
    description: "Poulet fondant, citron confit et olives. Le grand classique.",
    price: "65.00",
    currency: "MAD",
    categoryId: categories[0].id,
    imageUrl: "/assets/tajine.png",
    dietaryTags: [],
    isAvailable: true,
    ingredients: [
      {
        ingredientId: "olives",
        isOptional: true,
        ingredient: { name: "Olives", isAllergen: false },
      },
      {
        ingredientId: "poulet",
        isOptional: false,
        ingredient: { name: "Poulet", isAllergen: false },
      },
    ],
  },
  {
    id: "demo-couscous",
    name: "Couscous aux sept légumes",
    description: "Une semoule légère et des légumes généreux, à partager.",
    price: "70.00",
    currency: "MAD",
    categoryId: categories[1].id,
    imageUrl: "/assets/couscous.png",
    dietaryTags: ["VEGETARIAN"],
    isAvailable: true,
    ingredients: [
      {
        ingredientId: "semoule",
        isOptional: false,
        ingredient: { name: "Semoule de blé", isAllergen: true },
      },
    ],
  },
  {
    id: "demo-briouates",
    name: "Briouates croustillantes",
    description:
      "Trois pièces dorées au poulet et aux épices. À partager… ou pas.",
    price: "35.00",
    currency: "MAD",
    categoryId: categories[2].id,
    imageUrl: "/assets/briouates.png",
    dietaryTags: [],
    isAvailable: true,
    ingredients: [
      {
        ingredientId: "brick",
        isOptional: false,
        ingredient: { name: "Feuille de brick (blé)", isAllergen: true },
      },
    ],
  },
];
export const faqs = [
  {
    id: "demo-allergies",
    question: "Et pour les allergènes ?",
    answer:
      "Les informations sont fictives. Le blé est présent dans le couscous et les briouates. Nous ne garantissons pas l’absence de traces : confirmez toujours avec l’équipe.",
  },
  {
    id: "demo-orders",
    question: "Puis-je commander sans compte ?",
    answer:
      "Oui. Le parcours invité utilise un jeton privé pour le suivi. En démonstration, aucune commande réelle n’est envoyée.",
  },
  {
    id: "demo-hours",
    question: "Quand et où vous retrouver ?",
    answer:
      "Restaurant fictif : 12 rue du Soleil, Casablanca. Tous les jours 12h–22h. Livraison fictive Casablanca, 15 MAD. Contact de démonstration : bonjour@chhiwa.example.",
  },
];
