import catalog from "./demo-catalog.json";
export const categories = catalog.categories;
export const items = catalog.items;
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
    question: "Quels sont les horaires et l’adresse ?",
    answer:
      "Restaurant fictif : 12 rue du Soleil, Casablanca. Tous les jours 12h–22h. La livraison est désactivée dans cette démonstration. Contact de démonstration : bonjour@chhiwa.example.",
  },
];
