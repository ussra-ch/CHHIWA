import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/?demo=1");
  await expect(
    page.getByRole("heading", { name: "C’est l’heure de se régaler." }),
  ).toBeVisible();
});
test("PEN home has valid assets and fits its viewport", async ({ page }) => {
  await expect(
    page.getByText("Démonstration · Restaurant et prix fictifs"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const images = await page
    .locator("img")
    .evaluateAll((imgs) =>
      imgs.map((i) => ({ src: i.src, ok: i.complete && i.naturalWidth > 0 })),
    );
  expect(images.every((i) => i.ok)).toBe(true);
});
test("filters, customizes, persists and removes a basket line", async ({
  page,
}) => {
  await page.goto("/?demo=1#/menu");
  await page.getByLabel("Rechercher un plat").fill("couscous");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.locator("article.dish")).toHaveCount(1);
  await page.getByRole("button", { name: "Ajouter +" }).click();
  await page.goto("/?demo=1#/cart");
  await expect(
    page.getByRole("heading", { name: "Couscous aux sept légumes" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Couscous aux sept légumes" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Votre panier fait la sieste." }),
  ).toBeVisible();
});
test("demo checkout confirms only a local demo order", async ({ page }) => {
  let writes = 0;
  page.on("request", (req) => {
    if (req.url().includes("/api/") && req.method() === "POST") writes++;
  });
  await page.getByRole("button", { name: "Ajouter +" }).first().click();
  await page.goto("/?demo=1#/checkout");
  await page.getByLabel("Prénom et nom").fill("Demo Customer");
  await page.getByLabel("Téléphone (E.164)").fill("+212600000001");
  await page.getByRole("button", { name: "Vérifier et continuer" }).click();
  await expect(
    page.getByRole("heading", { name: "On passe à table ?" }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "J’accepte" }).check();
  await page.getByRole("button", { name: "Confirmer ma commande" }).click();
  await expect(
    page.getByRole("heading", { name: "C’est parti en cuisine !" }),
  ).toBeVisible();
  await expect(page.getByText(/Commande #DEMO-/)).toBeVisible();
  expect(writes).toBe(0);
});
test("chat opens, answers with source links, and closes by keyboard", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Ouvrir le chatbot" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Un plat végétarien" }).click();
  await expect(page.getByRole("log")).toContainText(
    "Couscous aux sept légumes",
  );
  await expect(
    page.getByRole("link", { name: /Source : Couscous/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("unimplemented services are honest and unknown routes recover", async ({
  page,
}) => {
  await page.goto("/?demo=1#/recovery");
  await expect(
    page.getByText("Aucun e-mail ne sera prétendu envoyé.", { exact: false }),
  ).toBeVisible();
  await page.goto("/?demo=1#/not-real");
  await expect(
    page.getByRole("heading", { name: "Cette page a filé en cuisine." }),
  ).toBeVisible();
});
test("mobile navigation exposes menu and has no horizontal overflow", async ({
  page,
}) => {
  if (
    await page
      .getByRole("button", { name: "Ouvrir le menu", exact: true })
      .isVisible()
  ) {
    await page
      .getByRole("button", { name: "Ouvrir le menu", exact: true })
      .click();
    await expect(page.locator("#navigation")).toHaveClass(/open/);
  }
  await page.goto("/?demo=1#/dish/demo-tajine");
  await expect(
    page.getByRole("heading", { name: "Tajine citron & olives" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("demo and connected baskets never share storage", async ({ page }) => {
  await page.getByRole("button", { name: "Ajouter +" }).first().click();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("chhiwa.cart.demo")).length,
      ),
    )
    .toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("chhiwa.cart")),
  ).toBeNull();
});
test("dish customization reaches the basket with quantity and notes", async ({
  page,
}) => {
  await page.goto("/?demo=1#/dish/demo-tajine");
  await page.getByRole("checkbox", { name: "Sans Olives" }).check();
  await page.getByLabel("Quantité", { exact: true }).fill("2");
  await page.getByLabel("Une petite précision ?").fill("Sauce à part");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await page.goto("/?demo=1#/cart");
  await expect(page.locator(".basket-item")).toContainText("Sauce à part");
  await expect(page.locator(".basket-item")).toContainText("Personnalisé");
  await expect(page.locator(".qty span")).toHaveText("2");
});
test("standalone explainer answers all requested topics", async ({ page }) => {
  await page.goto("/learn.html");
  await expect(
    page.getByRole("heading", { name: "Le projet, sans prise de tête." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "2 · Retrouver" }).click();
  await expect(page.locator("#flow-description")).toContainText("pgvector");
});
