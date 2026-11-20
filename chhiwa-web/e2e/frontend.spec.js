import { test, expect } from "@playwright/test";
import catalog from "../src/demo-catalog.json" with { type: "json" };
test("all pictures work and the hero includes meals without drinks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#menu-dishes .dish")).toHaveCount(20);
  await expect(page.locator(".hero-orbit-node")).toHaveCount(16);
  for (const name of [
    "Thé à la menthe",
    "Jus d’orange",
    "Citronnade maison",
    "Eau gazeuse",
  ]) {
    await expect(
      page
        .locator(".hero-orbit")
        .getByRole("button", { name: `Découvrir ${name}`, exact: true }),
    ).toHaveCount(0);
  }
  await page
    .getByRole("button", {
      name: "Découvrir Tajine bœuf aux pruneaux",
      exact: true,
    })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const item of catalog.items) {
    expect(item.imageUrl).not.toContain("mascot");
    const response = await page.request.get(item.imageUrl);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toMatch(/^image\//);
  }
  await page
    .getByRole("button", { name: "Découvrir Crème au lait", exact: true })
    .click();
  await expect(page.locator(".hero-orbit")).toHaveAttribute(
    "data-active-dish",
    "demo-creme-lait",
  );
  await expect(page.locator(".hero-orbit .hero-food")).toHaveAttribute(
    "src",
    /\/assets\/meals\/creme-lait\.jpg$/,
  );
  await expect(page.locator(".hero-discover")).toHaveAttribute(
    "href",
    "#/dish/demo-creme-lait",
  );
  const stage = page.locator("#menu-dishes");
  await page
    .getByRole("button", { name: "Plat précédent", exact: true })
    .click();
  await expect(stage.locator(".dish:visible h3")).toHaveText("Eau gazeuse");
  await stage.getByRole("button", { name: "Ajouter +", exact: true }).click();
  await page.goto("/?demo=1#/cart");
  await expect(
    page.getByRole("heading", { name: "Eau gazeuse", exact: true }),
  ).toBeVisible();
});
test("all twenty meals and drinks are visible on Accueil and La carte", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#home-menu .catalog-card")).toHaveCount(20);
  await expect(page.locator("#home-menu .catalog-group")).toHaveCount(6);
  await page
    .locator("#home-menu")
    .getByRole("link", { name: "Boissons 4", exact: true })
    .click();
  await expect(page.locator("#home-menu-demo-boissons")).toBeInViewport();
  await page.goto("/?demo=1#/menu");
  await expect(page.locator("#full-menu .catalog-card")).toHaveCount(20);
  await page
    .getByRole("combobox", { name: "Catégorie", exact: true })
    .selectOption("demo-boissons");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.locator("#full-menu .catalog-card")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Ajouter Thé à la menthe", exact: true })
    .click();
  await page.goto("/?demo=1#/cart");
  await expect(
    page.getByRole("heading", { name: "Thé à la menthe", exact: true }),
  ).toBeVisible();
});
test("connected menu loads every API page including items after the first fifty", async ({
  page,
}) => {
  const items = Array.from({ length: 51 }, (_, index) => ({
    ...catalog.items[0],
    id: `test-${index}`,
    name: `Plat ${index + 1}`,
  }));
  items[50] = {
    ...catalog.items.at(-1),
    id: "test-drink",
    name: "Boisson de fin de carte",
    imageUrl: null,
  };
  items[0].imageUrl = "/assets/hero.png";
  const offsets = [];
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    let json;
    if (url.pathname.endsWith("/menu/items")) {
      const offset = Number(url.searchParams.get("offset") || 0);
      const limit = Number(url.searchParams.get("limit") || 20);
      offsets.push(offset);
      json = {
        items: items.slice(offset, offset + limit),
        total: items.length,
      };
    } else if (url.pathname.endsWith("/menu/categories"))
      json = catalog.categories;
    else if (url.pathname.endsWith("/faqs")) json = [];
    else if (url.pathname.endsWith("/store"))
      json = {
        orderTypes: ["PICKUP"],
        paymentMethods: ["CASH"],
        currency: "MAD",
      };
    else
      return route.fulfill({
        status: 404,
        json: { message: "Unknown test route" },
      });
    await route.fulfill({ json });
  });
  await page.goto("/#/menu");
  await expect(page.locator("#full-menu .catalog-card")).toHaveCount(51);
  await expect(
    page
      .locator(".catalog-card")
      .filter({
        has: page.getByRole("heading", {
          name: "Boisson de fin de carte",
          exact: true,
        }),
      })
      .locator("img"),
  ).toHaveAttribute("src", /\/assets\/meals\/eau-gazeuse\.jpg$/);
  await expect(
    page
      .locator(".catalog-card")
      .filter({
        has: page.getByRole("heading", { name: "Plat 1", exact: true }),
      })
      .locator("img"),
  ).toHaveAttribute("src", /\/assets\/hero\.png$/);
  await expect(
    page
      .locator("#full-menu")
      .getByRole("heading", { name: "Boisson de fin de carte", exact: true }),
  ).toBeAttached();
  expect(offsets).toContain(50);
  await page
    .getByRole("button", {
      name: "Ajouter Boisson de fin de carte",
      exact: true,
    })
    .click();
  await page.goto("/#/cart");
  await expect(
    page.getByRole("heading", { name: "Boisson de fin de carte", exact: true }),
  ).toBeVisible();
});
test("home hero rotates its dish wheel automatically and updates the featured link", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const mascot = page.locator(".greeting-tajine");
  await expect(mascot).toHaveCSS("animation-name", "tajine-dance");
  const separated = await page.evaluate(() => {
    const mascot = document
      .querySelector(".hero-greeter")
      .getBoundingClientRect();
    const controls = document
      .querySelector(".hero-orbit-controls")
      .getBoundingClientRect();
    return (
      mascot.right <= controls.left ||
      mascot.left >= controls.right ||
      mascot.bottom <= controls.top ||
      mascot.top >= controls.bottom
    );
  });
  expect(separated).toBe(true);
  const hero = page.locator(".hero-orbit");
  await hero.scrollIntoViewIfNeeded();
  const initial = await hero.getAttribute("data-active-dish");
  await expect(hero).not.toHaveAttribute("data-active-dish", initial, {
    timeout: 10000,
  });
  const changed = await hero.getAttribute("data-active-dish");
  await expect(hero.locator(".hero-discover")).toHaveAttribute(
    "href",
    `#/dish/${changed}`,
  );
  await expect(hero.locator("[data-hero-pause]")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(mascot).toHaveCSS("animation-name", "none");
  await page
    .getByRole("button", { name: "Plat vedette suivant", exact: true })
    .click();
  await expect(hero).not.toHaveAttribute("data-active-dish", changed);
  expect(await hero.locator(".hero-food").getAttribute("alt")).toBeTruthy();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("Accueil automatically animates its featured dishes and can pause", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const stage = page.locator("#menu-dishes");
  await stage.scrollIntoViewIfNeeded();
  await expect(stage).toHaveClass(/motion-ready/);
  await expect(stage.locator(".dish:visible")).toHaveCount(1);
  await expect(page.locator(".dish-position")).toContainText("2 /", {
    timeout: 9000,
  });
  await page
    .getByRole("button", { name: "Pause animation", exact: true })
    .click();
  const position = await page.locator(".dish-position").textContent();
  await page.waitForTimeout(3800);
  await expect(page.locator(".dish-position")).toHaveText(position);
  await expect(
    page.getByRole("button", { name: "Reprendre l’animation", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page
    .getByRole("button", { name: "Reprendre l’animation", exact: true })
    .click();
  await page.waitForTimeout(3800);
  await expect(page.locator(".dish-position")).toHaveText(position);
});
test("menu animates plates and text, cycles dishes and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?demo=1#/menu");
  const stage = page.locator("#menu-dishes");
  await expect(stage.locator(".dish:visible")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Plats suivants", exact: true })
    .click();
  await expect
    .poll(() =>
      stage.evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBeGreaterThan(0);
  await expect(stage.locator(".dish:visible")).toHaveCount(1);
  await expect(stage.locator(".dish:visible h3")).toHaveText(
    "Couscous au poulet",
  );
  await stage.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(stage.locator(".dish:visible")).toHaveCount(1);
  await expect(stage.locator(".dish:visible h3")).toHaveText(
    "Tajine poulet citron",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page
    .getByRole("button", { name: "Plats précédents", exact: true })
    .click();
  await expect(stage.locator(".dish:visible h3")).toHaveText("Eau gazeuse");
  expect(
    await stage.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await stage.getByRole("button", { name: "Ajouter +", exact: true }).click();
  await page.goto("/?demo=1#/cart");
  await expect(
    page.getByRole("heading", { name: "Eau gazeuse" }),
  ).toBeVisible();
});
test.beforeEach(async ({ page }) => {
  await page.goto("/?demo=1");
  await expect(
    page.getByRole("heading", { name: "C’est l’heure de se régaler." }),
  ).toBeVisible();
});
test("PEN home has valid assets and fits its viewport", async ({ page }) => {
  await expect(page.locator(".demo")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("img").evaluateAll((imgs) =>
    Promise.all(
      imgs.map(async (img) => {
        img.loading = "eager";
        await img.decode().catch(() => {});
      }),
    ),
  );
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
  await page.getByLabel("Rechercher un plat").fill("Couscous au poulet");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.locator("article.dish")).toHaveCount(1);
  await page.getByRole("button", { name: "Ajouter +" }).click();
  await page.goto("/?demo=1#/cart");
  await expect(
    page.getByRole("heading", { name: "Couscous au poulet" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Couscous au poulet" }),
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
  await expect(page.getByRole("log")).toContainText("Briouates aux légumes");
  await expect(
    page.getByRole("link", { name: /Source : Briouates/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("chat remembers allergies for desserts, links dishes and resets with a new conversation", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Ouvrir le chatbot" }).click();
  const input = page.getByRole("textbox", { name: "Votre message" });
  const send = async (text) => {
    await input.fill(text);
    await page.getByRole("button", { name: "Envoyer le message" }).click();
  };
  await send("Je suis allergique aux amandes et au lait");
  await send("Et un dessert ?");
  const last = page.locator(".bubble:not(.user)").last();
  await expect(last).toContainText("Orange");
  await expect(last).toContainText("traces");
  await expect(last).not.toContainText("Crème");
  await expect(
    page.locator(".chat-picks").last().getByRole("link").first(),
  ).toHaveAttribute("href", /dish/);
  await page.getByRole("button", { name: "Nouveau", exact: true }).click();
  await send("Un dessert");
  await expect(page.locator(".bubble:not(.user)").last()).toContainText(
    "Crème",
  );
  await send("Vos horaires ?");
  await expect(page.locator(".bubble:not(.user)").last()).toContainText(
    "12h 7ta 22h",
  );
});
test("chat understands Arabizi cravings and the reported cinnamon allergy spelling", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Ouvrir le chatbot" }).click();
  const send = async (text) => {
    await page.getByRole("textbox", { name: "Votre message" }).fill(text);
    await page.getByRole("button", { name: "Envoyer le message" }).click();
  };
  await send("brit nakol chi haja malha w hlwa en meme temps");
  await expect(page.locator(".bubble:not(.user)").last()).toContainText(
    "pruneaux",
  );
  await send("je suis allergique en vers la canelle");
  await expect(page.locator(".bubble:not(.user)").last()).toContainText(
    "cannelle",
  );
  await expect(page.locator(".bubble:not(.user)").last()).not.toContainText(
    "Chno smit",
  );
  await send("la canelle");
  await expect(page.locator(".bubble:not(.user)").last()).not.toContainText(
    "Chno smit",
  );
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
    page.getByRole("heading", { name: "Tajine poulet citron" }),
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

test("admin preview shows responsive statistics, real filters and safe exports", async ({
  page,
}) => {
  const writes = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") && r.method() !== "GET") writes.push(r.url());
  });
  await page.goto("/?demo=1#/admin");
  await expect(
    page.getByRole("heading", { name: /Bonjour, la maison/ }),
  ).toBeVisible();
  await expect(page.locator(".admin-kpi")).toHaveCount(4);
  await expect(page.locator(".admin-bar")).toHaveCount(7);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "30 jours", exact: true }).click();
  await expect(page.locator(".admin-bar")).toHaveCount(30);
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /Exporter les chiffres/ }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "chhiwa-statistiques.csv",
  );
  await page.locator(".admin-bar.latest").click();
  await expect(page.getByText(/Journée filtrée/)).toBeVisible();
  await page
    .getByRole("button", { name: "Réinitialiser", exact: true })
    .click();
  await page.getByRole("button", { name: "Suivant →", exact: true }).click();
  await expect(page.locator(".admin-pagination")).toContainText(
    "26–42 sur 42 commandes",
  );

  await page
    .getByRole("navigation", { name: "Sections administration" })
    .getByRole("link", { name: /Commandes/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Chaque commande compte." }),
  ).toBeVisible();
  await page.getByLabel("Client, téléphone ou numéro").fill("Salma");
  await page.getByRole("button", { name: "Filtrer", exact: true }).click();
  await expect(page.locator(".admin-table tbody tr").first()).toContainText(
    "Salma",
  );
  const orderDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /Exporter cette page/ }).click();
  expect((await orderDownload).suggestedFilename()).toBe(
    "chhiwa-commandes-page.csv",
  );
  await page
    .locator(".admin-table tbody tr")
    .first()
    .getByRole("link", { name: "Voir ↗" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Le bon de cuisine" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Marquer/ })).toBeDisabled();
  expect(writes).toEqual([]);
});

test("admin preview exposes menu and restaurant sections without layout overflow", async ({
  page,
}) => {
  await page.goto("/?demo=1#/admin/menu");
  await expect(page.locator(".admin-menu-card")).toHaveCount(20);
  await page.getByLabel("Chercher dans la carte").fill("Tajine");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.locator(".admin-menu-card")).toHaveCount(4);
  for (const section of [
    "categories",
    "ingredients",
    "faqs",
    "knowledge",
    "users",
    "settings",
  ]) {
    await page.goto("/?demo=1#/admin/" + section);
    await expect(page.locator(".admin-content h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
