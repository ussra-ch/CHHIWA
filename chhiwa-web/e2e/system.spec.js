import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { DatabaseService } from "../../chhiwa-api/dist/database/database.service.js";
process.loadEnvFile("../chhiwa-api/.env");
const db = new DatabaseService();
const marker = randomUUID();
let category, item, drink, customer, staff, guestOrder, ingredient;
const password = "Only-test-password-123";
test.beforeAll(async () => {
  await db.$connect();
  category = await db.menuCategory.create({
    data: { name: `System ${marker}`, slug: `system-${marker}` },
  });
  ingredient = await db.ingredient.create({
    data: { name: `System ingredient ${marker}`, isAllergen: false },
  });
  item = await db.menuItem.create({
    data: {
      categoryId: category.id,
      name: `System Tajine ${marker}`,
      slug: `system-tajine-${marker}`,
      price: "65.00",
      imageUrl: "/assets/tajine.png",
      preparationMinutes: 18,
      dietaryTags: ["VEGAN"],
      ingredients: {
        create: {
          ingredientId: ingredient.id,
          quantity: "125.000",
          unit: "g",
          isOptional: true,
        },
      },
    },
  });
  drink = await db.menuItem.create({
    data: {
      categoryId: category.id,
      name: `System Mint Tea ${marker}`,
      slug: `system-drink-${marker}`,
      price: "18.00",
      dietaryTags: ["VEGAN"],
    },
  });
});
test.afterAll(async () => {
  const users = (
    await db.user.findMany({
      where: { email: { contains: marker } },
      select: { id: true },
    })
  ).map((user) => user.id);
  await db.chatbotConversation.deleteMany({
    where: {
      OR: [{ userId: { in: users } }, ...(item ? [{ title: item.name }] : [])],
    },
  });
  await db.order.deleteMany({
    where: {
      OR: [
        { userId: { in: users } },
        ...(item ? [{ items: { some: { menuItemId: item.id } } }] : []),
      ],
    },
  });
  if (category) {
    await db.menuItem.deleteMany({ where: { categoryId: category.id } });
    await db.menuCategory.delete({ where: { id: category.id } });
  }
  if (ingredient) await db.ingredient.delete({ where: { id: ingredient.id } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
test("browser registration → meal and drink → server-priced order → private tracking → staff completion", async ({
  page,
  request,
}) => {
  const email = `system-${marker}@example.com`;
  await page.goto("/#/register");
  await page.getByLabel("Prénom et nom").fill("System Customer");
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(
    page.getByRole("heading", { name: "Bessaha, System." }),
  ).toBeVisible();
  customer = (await db.user.findUniqueOrThrow({ where: { email } })).id;
  await page.goto(`/#/dish/${item.id}`);
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await page.goto(`/#/dish/${drink.id}`);
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await page.goto("/#/checkout");
  await page.getByLabel("Téléphone (E.164)").fill("+212600000001");
  await page.getByRole("button", { name: "Vérifier et continuer" }).click();
  await expect(
    page.getByRole("heading", { name: "On passe à table ?" }),
  ).toBeVisible();
  await expect(page.locator(".summary .total")).toContainText("83");
  await page.getByRole("checkbox", { name: "J’accepte" }).check();
  await page.getByRole("button", { name: "Confirmer ma commande" }).click();
  await expect(
    page.getByRole("heading", { name: "C’est parti en cuisine !" }),
  ).toBeVisible();
  const orderId = new URL(page.url()).hash.split("/").at(-1);
  const saved = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });
  expect(saved.total.toFixed(2)).toBe("83.00");
  expect(saved.items).toHaveLength(2);
  expect(saved.items.map((line) => line.menuItemId).sort()).toEqual(
    [item.id, drink.id].sort(),
  );
  expect(saved.userId).toBe(customer);
  expect((await request.get(`/api/v1/orders/${orderId}`)).status()).toBe(404);
  const staffEmail = `staff-${marker}@example.com`;
  const registration = await request.post("/api/v1/auth/register", {
    data: { name: "System Staff", email: staffEmail, password },
  });
  expect(registration.status()).toBe(201);
  staff = (await registration.json()).user.id;
  await db.user.update({ where: { id: staff }, data: { role: "STAFF" } });
  await page.goto("/#/account");
  await page
    .getByRole("button", { name: "Se déconnecter", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "On se retrouve ?" }),
  ).toBeVisible();
  await page.getByLabel("E-mail ou téléphone").fill(staffEmail);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Se connecter →", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bessaha, System." }),
  ).toBeVisible();
  await page.goto("/#/admin");
  await expect(
    page.getByRole("heading", { name: /Bonjour, la maison/ }),
  ).toBeVisible();
  await expect(page.locator(".admin-kpi")).toHaveCount(4);
  await expect(
    page
      .getByRole("navigation", { name: "Sections administration" })
      .getByRole("link", { name: /Équipe & accès/ }),
  ).toHaveCount(0);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(`/#/staff/orders/${orderId}`);
  for (const state of ["Confirmée", "En préparation", "Prête"]) {
    await page
      .getByRole("button", { name: `Marquer ${state}`, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: state, exact: true }),
    ).toBeVisible();
  }
  await page
    .getByRole("button", { name: "Confirmer les espèces reçues" })
    .click();
  await expect(page.locator("#main")).toContainText("PAID");
  await page
    .getByRole("button", { name: "Marquer Terminée", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Terminée", exact: true }),
  ).toBeVisible();
});
test("guest browser order survives reload and rejects another guest token", async ({
  page,
  request,
}) => {
  await page.goto(`/#/dish/${item.id}`);
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await page.goto("/#/checkout");
  await page.getByLabel("Prénom et nom").fill("Guest System");
  await page.getByLabel("Téléphone (E.164)").fill("+212600000002");
  await page.getByRole("button", { name: "Vérifier et continuer" }).click();
  await expect(
    page.getByRole("heading", { name: "On passe à table ?" }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "J’accepte" }).check();
  await page.getByRole("button", { name: "Confirmer ma commande" }).click();
  await expect(
    page.getByRole("heading", { name: "C’est parti en cuisine !" }),
  ).toBeVisible();
  guestOrder = new URL(page.url()).hash.split("/").at(-1);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "C’est parti en cuisine !" }),
  ).toBeVisible();
  expect(
    (
      await request.get(`/api/v1/orders/${guestOrder}`, {
        headers: { "X-Guest-Token": "x".repeat(43) },
      })
    ).status(),
  ).toBe(404);
});
test("browser chatbot persists a real sourced turn without a paid AI request", async ({
  page,
}) => {
  await page.goto("/#/chat");
  await page
    .getByRole("textbox", { name: "Votre message", exact: true })
    .fill(item.name);
  await page.getByRole("button", { name: "Envoyer le message" }).click();
  await expect(
    page.getByRole("link", { name: `Source : ${item.name} ↗` }),
  ).toBeVisible();
  const convo = await db.chatbotConversation.findFirst({
    where: { title: item.name },
    include: { messages: true },
  });
  expect(convo.messages).toHaveLength(2);
  await db.chatbotConversation.delete({ where: { id: convo.id } });
});

test("staff edit preserves dietary tags and ingredient quantities", async ({
  page,
}) => {
  await page.goto("/#/login");
  await page
    .getByLabel("E-mail ou téléphone")
    .fill(`staff-${marker}@example.com`);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Se connecter →", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bessaha, System." }),
  ).toBeVisible();
  await page.goto(`/#/staff/menu/${item.id}`);
  await expect(
    page.getByRole("heading", { name: "Modifier le plat" }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", {
      name: "Vegan — information vérifiée par l’équipe",
      exact: true,
    }),
  ).toBeChecked();
  await page
    .getByRole("button", { name: "Enregistrer le plat", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Une carte qui donne envie." }),
  ).toBeVisible();
  const saved = await db.menuItem.findUniqueOrThrow({
    where: { id: item.id },
    include: { ingredients: true },
  });
  expect(saved.dietaryTags).toEqual(["VEGAN"]);
  expect(saved.imageUrl).toBe("/assets/tajine.png");
  expect(saved.preparationMinutes).toBe(18);
  expect(saved.ingredients[0].quantity.toFixed(3)).toBe("125.000");
  expect(saved.ingredients[0].unit).toBe("g");
});
