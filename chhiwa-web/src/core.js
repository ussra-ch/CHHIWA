export const escape = (value = "") =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
export const money = (value) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(
    Number(value) || 0,
  );
export function readJson(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function safeCart(value) {
  return Array.isArray(value)
    ? value
        .filter(
          (item) =>
            item &&
            typeof item.menuItemId === "string" &&
            typeof item.name === "string" &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0 &&
            item.quantity <= 20 &&
            Array.isArray(item.excludedIngredientIds) &&
            item.excludedIngredientIds.every((id) => typeof id === "string"),
        )
        .slice(0, 50)
    : [];
}
export function changeQuantity(cart, key, delta) {
  return cart
    .map((item) =>
      item.key === key
        ? { ...item, quantity: Math.min(20, item.quantity + delta) }
        : item,
    )
    .filter((item) => item.quantity > 0);
}
export const basketItems = (cart) =>
  cart.map(({ menuItemId, quantity, notes, excludedIngredientIds }) => ({
    menuItemId,
    quantity,
    ...(notes ? { notes } : {}),
    ...(excludedIngredientIds.length ? { excludedIngredientIds } : {}),
  }));
export function guestSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
export function safeImage(url) {
  try {
    const u = new URL(url, location.origin);
    return u.origin === location.origin || u.protocol === "https:"
      ? u.href
      : "/assets/tajine.png";
  } catch {
    return "/assets/tajine.png";
  }
}
export const statusName = (status) =>
  ({
    PENDING: "À confirmer",
    CONFIRMED: "Confirmée",
    PREPARING: "En préparation",
    READY: "Prête",
    COMPLETED: "Terminée",
    CANCELLED: "Annulée",
  })[status] || status;
export const nextStatus = (status) =>
  ({
    PENDING: "CONFIRMED",
    CONFIRMED: "PREPARING",
    PREPARING: "READY",
    READY: "COMPLETED",
  })[status];
