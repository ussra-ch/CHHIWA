import "./style.css";
import { respond } from "./assistant.ts";
import { api, demo } from "./api.js";
import {
  escape as e,
  money,
  readJson,
  safeCart,
  changeQuantity,
  basketItems,
  safeImage,
  statusName,
  nextStatus,
} from "./core.js";
import * as fixture from "./demo.js";
import mealImages from "./meal-images.json";
const withMenuImage = (item) => ({
  ...item,
  imageUrl: item.imageUrl || mealImages[item.slug] || null,
});

const app = document.querySelector("#app");
const cartKey = demo ? "chhiwa.cart.demo" : "chhiwa.cart";
const checkoutKey = demo ? "chhiwa.checkout.demo" : "chhiwa.checkout";
const ordersKey = demo ? "chhiwa.orders.demo" : "chhiwa.orders";
const state = {
  cart: safeCart(readJson(localStorage, cartKey, [])),
  user: null,
  store: null,
  items: [],
  categories: [],
  faqs: [],
  offline: "",
  chatOpen: false,
  chat: null,
  messages: [],
  chatPending: null,
  chatBusy: false,
  search: "",
  category: "",
  vegetarian: false,
  offset: 0,
  total: 0,
};
let renderId = 0;
let lastFocus;
const route = () => location.hash.slice(1).split("?")[0] || "/";
const go = (path) => {
  if (route() === path) render();
  else location.hash = path;
};
const link = (path, label, cls = "") =>
  `<a class="${cls}" href="#${e(path)}">${label}</a>`;
const btn = (label, action, cls = "secondary", extra = "") =>
  `<button class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const field = (name, label, value = "", type = "text", extra = "") =>
  `<label class="field">${label}<input name="${name}" type="${type}" value="${e(value)}" ${extra}></label>`;
const select = (name, label, values, current = "") =>
  `<label class="field">${label}<select name="${name}">${values.map(([v, t]) => `<option value="${e(v)}" ${v === current ? "selected" : ""}>${e(t)}</option>`).join("")}</select></label>`;
const note = (text, cls = "") => `<p class="note ${cls}">${e(text)}</p>`;
const title = (eyebrow, heading, description = "") =>
  `<p class="eyebrow">${eyebrow}</p><h1>${heading}</h1>${description ? `<p class="lead">${description}</p>` : ""}`;
const empty = (
  heading,
  description,
  action = link("/menu", "Explorer la carte ↗", "btn"),
) =>
  `<div class="empty"><img src="/assets/mascot.png" alt="Le petit tajine Chhiwa"><h2>${heading}</h2><p class="muted">${description}</p><div class="actions">${action}</div></div>`;
const form = (name, content, submit = "Enregistrer") =>
  `<form data-form="${name}" class="stack"><div class="form-error error note" role="alert"></div>${content}<button class="btn" type="submit">${submit}</button></form>`;
const knownOrders = () => readJson(sessionStorage, ordersKey, []);
const saveOrders = (orders) =>
  sessionStorage.setItem(ordersKey, JSON.stringify(orders));
const saveCart = () => {
  localStorage.setItem(cartKey, JSON.stringify(state.cart));
  sessionStorage.removeItem(checkoutKey);
};
function toast(text) {
  const node = document.querySelector("#toast");
  node.textContent = text;
  node.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove("show"), 3500);
}
function header() {
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  return `<div class="ribbon">BESSAHA ! · Des recettes marocaines, une bonne dose de bonheur.</div><header><div class="wrap header">${link("/", "chhiwa.", "logo")}<nav aria-label="Navigation principale" id="navigation">${link("/menu", "La carte")}${link("/story", "Notre histoire")}${link("/help", "Aide")}${state.user?.role !== "CUSTOMER" && state.user ? link("/staff", "Équipe") : ""}</nav><div class="tools">${link(state.user ? "/account" : "/login", state.user ? e(state.user.name.split(" ")[0]) : "Mon compte", "account-link")}${link("/cart", `Panier · ${count}`, "btn small")}<button class="icon-btn nav-toggle" data-action="nav" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="navigation">☰</button></div></div></header>`;
}
const footer = () =>
  `<footer><div class="wrap footer">${link("/", "chhiwa.", "logo")}<div class="footer-links">${link("/story", "Notre histoire")}${link("/contact", "Contact")}${link("/privacy", "Confidentialité")}${link("/terms", "Conditions")}<a href="/learn.html">Comprendre le projet ↗</a></div><span>Du Maroc, avec amour ♡</span></div></footer><div class="mobile-nav" aria-label="Navigation mobile">${link("/", "Accueil")}${link("/menu", "La carte")}${link("/chat", "✦ Chhiwa")}${link("/account", "Compte")}</div><button class="chat-launch" data-action="open-chat" aria-label="Ouvrir le chatbot"><span>✦</span>Un coup de faim ?</button>`;
function dish(item) {
  const image = e(safeImage(item.imageUrl || "/assets/mascot.png"));
  const tag = item.dietaryTags?.includes("VEGAN")
    ? "Vegan"
    : item.dietaryTags?.includes("VEGETARIAN")
      ? "Végétarien"
      : "À savourer";
  return `<article class="dish"><div class="dish-stage"><img class="dish-backdrop" src="${image}" alt="" loading="eager"><span class="tag dish-tag">${tag}</span>${link(`/dish/${item.id}`, `<img class="dish-plate" src="${image}" alt="${e(item.name)}" loading="eager">`, "dish-image-link")}</div><div class="dish-content"><h3>${link(`/dish/${item.id}`, e(item.name))}</h3><span class="price">${money(item.price)}</span><p class="muted">${e(item.description)}</p><div class="dish-foot">${btn("Ajouter +", "add", "dish-add", `data-id="${e(item.id)}"`)}${link(`/dish/${item.id}`, "Voir la recette ↗", "dish-recipe")}</div></div></article>`;
}
const callout = () =>
  `<div class="assistant-callout box"><img src="/assets/mascot.png" alt=""><div><h3>Une envie, pas encore une idée ?</h3><p class="muted">Dites à Chhiwa ce que vous aimez.</p></div>${btn("Aidez-moi à choisir ↗", "open-chat")}</div>`;
async function loadAllMenu(filters = {}) {
  const items = [];
  let total;
  do {
    const query = new URLSearchParams({
      ...filters,
      limit: "50",
      offset: String(items.length),
    });
    const result = await api(`/menu/items?${query}`);
    total = result.total;
    if (!result.items.length && items.length < total)
      throw new Error("La carte a changé. Veuillez réessayer.");
    items.push(...result.items.map(withMenuImage));
  } while (items.length < total);
  return { items, total };
}
function fullCatalog(items, id = "full-menu") {
  if (!items.length) return "";
  const groups = new Map(
    state.categories.map((category) => [
      category.id,
      { ...category, items: [] },
    ]),
  );
  for (const item of items) {
    if (!groups.has(item.categoryId))
      groups.set(item.categoryId, {
        id: item.categoryId,
        name: item.category?.name || "À découvrir",
        items: [],
      });
    groups.get(item.categoryId).items.push(item);
  }
  const visible = [...groups.values()].filter(
    (category) => category.items.length,
  );
  return `<section class="section full-catalog" id="${id}" aria-label="Tous les plats et boissons"><div class="section-head"><h2>Tous les plats & boissons.</h2><span class="muted">${items.length} articles</span></div><nav class="catalog-categories" aria-label="Parcourir les catégories">${visible.map((category) => `<a class="pill" href="#${route()}" data-action="catalog-category" data-target="${e(id)}-${e(category.id)}">${e(category.name)} <span>${category.items.length}</span></a>`).join("")}</nav>${visible.map((category) => `<section class="catalog-group" id="${e(id)}-${e(category.id)}"><h3 class="catalog-category-title">${e(category.name)} <span>${category.items.length}</span></h3><div class="catalog-grid">${category.items.map((item) => `<article class="catalog-card"><a href="#/dish/${e(item.id)}" class="catalog-photo"><img src="${e(safeImage(item.imageUrl || "/assets/mascot.png"))}" alt="${e(item.name)}" loading="lazy">${!item.imageUrl ? "<small>Photo à venir</small>" : ""}</a><div class="catalog-info"><h4>${link(`/dish/${item.id}`, e(item.name))}</h4><p>${e(item.description)}</p><div class="catalog-card-foot"><span class="price">${money(item.price)}</span>${btn("+", "add", "catalog-add", `data-id="${e(item.id)}" aria-label="Ajouter ${e(item.name)}"`)}</div></div></article>`).join("")}</div></section>`).join("")}</section>`;
}
let disposeDishMotion = () => {};
let disposeHeroMotion = () => {};
const heroMeals = () => {
  const drinkCategories = new Set(
    state.categories
      .filter(
        (category) =>
          category.slug === "boissons" ||
          category.name?.toLowerCase() === "boissons",
      )
      .map((category) => category.id),
  );
  const meals = state.items.filter(
    (item) =>
      !drinkCategories.has(item.categoryId) &&
      item.category?.slug !== "boissons",
  );
  const photographed = meals.filter((item) => item.imageUrl);
  return photographed.length ? photographed : meals;
};
function homeHeroStage() {
  const meals = heroMeals();
  const first = meals[0];
  return `<div class="hero-stage hero-orbit" aria-label="Les plats tournent, les envies aussi"><div class="hero-orbit-sky"></div><div class="hero-orbit-track"><div class="hero-orbit-wheel ${meals.length > 8 ? "hero-orbit-many" : ""}">${Array.from(
    { length: Math.max(meals.length, 6) },
    (_, index) => {
      const item = meals[index % meals.length];
      if (!item) return "";
      const angle = (index * Math.PI * 2) / Math.max(meals.length, 6);
      return `<button type="button" class="hero-orbit-node" data-hero-index="${index % meals.length}" style="left:${50 + 44 * Math.sin(angle)}%;top:${50 - 44 * Math.cos(angle)}%" aria-label="Découvrir ${e(item.name)}"><img src="${e(safeImage(item.imageUrl || "/assets/mascot.png"))}" alt=""></button>`;
    },
  ).join(
    "",
  )}</div></div><img class="hero-food" src="${e(safeImage(first?.imageUrl || "/assets/hero.png"))}" alt="${e(first?.name || "Un tajine au citron confit et aux olives")}"><span class="sun-tag">Beldi & happy ✦</span><div class="hero-caption"><p class="eyebrow">Le chouchou de la maison</p><h3>${e(first?.name || "Tajine citron & olives")}</h3><span class="price hero-price">${first ? money(first.price) : ""}</span>${first ? link(`/dish/${first.id}`, "Découvrir ce plat ↗", "text-link hero-discover") : ""}</div><div class="hero-orbit-controls"><button class="icon-btn" type="button" data-hero-step="-1" aria-label="Plat vedette précédent">←</button><button class="icon-btn" type="button" data-hero-step="1" aria-label="Plat vedette suivant">→</button></div></div>`;
}
function initializeHeroMotion() {
  const stage = document.querySelector(".hero-orbit");
  const meals = heroMeals();
  if (!stage || !meals.length) return;
  let index = 0,
    turn = 0,
    busy = false;
  const wheel = stage.querySelector(".hero-orbit-wheel");
  const plate = stage.querySelector(".hero-food");
  const caption = stage.querySelector(".hero-caption");
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const change = async (next) => {
    if (busy || meals.length < 2 || next === index) return;
    busy = true;
    let steps = next - index;
    if (Math.abs(steps) > meals.length / 2)
      steps -= Math.sign(steps) * meals.length;
    const direction = Math.sign(steps) || 1;
    turn -= steps * (360 / Math.max(meals.length, 6));
    index = (next + meals.length) % meals.length;
    const meal = meals[index];
    wheel.style.transform = `translateX(-50%) rotate(${turn}deg)`;
    stage.querySelectorAll(".hero-orbit-node").forEach((node) => {
      node.style.transform = `translate(-50%, -50%) rotate(${-turn}deg)`;
      node.setAttribute(
        "aria-pressed",
        String(Number(node.dataset.heroIndex) === index),
      );
    });
    const old = plate.cloneNode();
    old.classList.add("hero-food-outgoing");
    old.alt = "";
    old.setAttribute("aria-hidden", "true");
    plate.before(old);
    plate.src = safeImage(meal.imageUrl || "/assets/mascot.png");
    plate.alt = meal.name;
    caption.querySelector("h3").textContent = meal.name;
    caption.querySelector(".hero-price").textContent = money(meal.price);
    caption.querySelector("a").href = `#/dish/${meal.id}`;
    const animations = [];
    if (!reduced()) {
      const timing = {
        duration: 950,
        easing: "cubic-bezier(.22,.7,.2,1)",
        fill: "both",
      };
      animations.push(
        old.animate(
          [
            { opacity: 1, transform: "translateX(-50%) rotate(0) scale(1)" },
            {
              opacity: 0,
              transform: `translateX(-50%) rotate(${-direction * 65}deg) scale(.7)`,
            },
          ],
          timing,
        ),
      );
      animations.push(
        plate.animate(
          [
            {
              opacity: 0,
              transform: `translateX(-50%) rotate(${direction * 75}deg) scale(.65)`,
            },
            { opacity: 1, transform: "translateX(-50%) rotate(0) scale(1)" },
          ],
          timing,
        ),
      );
      animations.push(
        caption.animate(
          [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { ...timing, duration: 650 },
        ),
      );
      await Promise.allSettled(
        animations.map((animation) => animation.finished),
      );
    }
    old.remove();
    animations.forEach((animation) => animation.cancel());
    busy = false;
    stage.dataset.activeDish = meal.id;
  };
  stage.dataset.activeDish = meals[0].id;
  stage.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-hero-step"))
      change(index + Number(button.dataset.heroStep));
    if (button.hasAttribute("data-hero-index"))
      change(Number(button.dataset.heroIndex));
  });
  const timer = setInterval(() => {
    const rect = stage.getBoundingClientRect();
    if (
      !reduced() &&
      !document.hidden &&
      !stage.contains(document.activeElement) &&
      rect.bottom > 100 &&
      rect.top < innerHeight
    )
      change(index + 1);
  }, 3800);
  disposeHeroMotion = () => clearInterval(timer);
}
function initializeDishMotion() {
  const stage = document.getElementById("menu-dishes");
  if (!stage) return;
  const cards = [...stage.querySelectorAll(".dish")];
  if (!cards.length) return;
  let current = 0;
  let busy = false;
  let paused = false;
  let lastInteraction = 0;
  stage.classList.add("motion-ready");
  const status = document.createElement("p");
  status.className = "dish-position";
  status.setAttribute("aria-live", "polite");
  stage.after(status);
  const controls = document.createElement("div");
  controls.className = "dish-motion-controls";
  controls.innerHTML = `<button class="btn secondary small" type="button" data-step="-1" aria-label="Plat précédent">←</button><button class="btn secondary small" type="button" data-pause aria-pressed="false">Pause animation</button><button class="btn secondary small" type="button" data-step="1" aria-label="Plat suivant">→</button>`;
  status.after(controls);
  controls.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    lastInteraction = Date.now();
    if (button.hasAttribute("data-step"))
      stage.moveDish(Number(button.dataset.step));
    else {
      paused = !paused;
      button.setAttribute("aria-pressed", String(paused));
      button.textContent = paused ? "Reprendre l’animation" : "Pause animation";
    }
  });
  const timer = setInterval(() => {
    const rect = stage.getBoundingClientRect();
    if (
      !paused &&
      !document.hidden &&
      !stage.contains(document.activeElement) &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      Date.now() - lastInteraction > 4500 &&
      rect.top < innerHeight - 100 &&
      rect.bottom > 180
    )
      stage.moveDish(1, true);
  }, 3500);
  disposeDishMotion = () => clearInterval(timer);
  const update = () => {
    status.textContent = `${current + 1} / ${cards.length} · ${cards[current].querySelector("h3").textContent}`;
    cards.forEach((card, index) => {
      card.hidden = index !== current;
      card.inert = index !== current;
    });
  };
  update();
  stage.moveDish = async (direction, automatic = false) => {
    if (!automatic) lastInteraction = Date.now();
    if (busy || cards.length < 2) return;
    busy = true;
    const outgoing = cards[current];
    current = (current + direction + cards.length) % cards.length;
    const incoming = cards[current];
    const restoreFocus = outgoing.contains(document.activeElement);
    outgoing.inert = true;
    incoming.hidden = false;
    incoming.inert = false;
    incoming.classList.add("dish-incoming");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animations = [];
    if (!reduced) {
      const timing = {
        duration: 720,
        easing: "cubic-bezier(.22,.7,.2,1)",
        fill: "both",
      };
      const animate = (card, selector, frames, options = timing) => {
        animations.push(card.querySelector(selector).animate(frames, options));
      };
      animate(outgoing, ".dish-plate", [
        { transform: "translateX(0) rotate(0)", opacity: 1 },
        {
          transform: `translateX(${-direction * 350}px) rotate(${-direction * 65}deg) scale(.8)`,
          opacity: 0,
        },
      ]);
      animate(incoming, ".dish-plate", [
        {
          transform: `translateX(${direction * 350}px) rotate(${direction * 65}deg) scale(.8)`,
          opacity: 0,
        },
        { transform: "translateX(0) rotate(0) scale(1)", opacity: 1 },
      ]);
      animate(
        outgoing,
        ".dish-content",
        [
          { opacity: 1, transform: "translateY(0)" },
          { opacity: 0, transform: "translateY(20px)" },
        ],
        { ...timing, duration: 260 },
      );
      animate(
        incoming,
        ".dish-content",
        [
          { opacity: 0, transform: "translateY(22px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { ...timing, delay: 180, duration: 460 },
      );
      animate(outgoing, ".dish-backdrop", [{ opacity: 0.22 }, { opacity: 0 }]);
      animate(incoming, ".dish-backdrop", [{ opacity: 0 }, { opacity: 0.22 }]);
      await Promise.allSettled(
        animations.map((animation) => animation.finished),
      );
    }
    incoming.classList.remove("dish-incoming");
    update();
    animations.forEach((animation) => animation.cancel());
    busy = false;
    if (restoreFocus && stage.isConnected) stage.focus({ preventScroll: true });
  };
  stage.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      stage.moveDish(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  let start;
  stage.addEventListener("dragstart", (event) => event.preventDefault());
  stage.addEventListener("pointerdown", (event) => {
    start = { x: event.clientX, y: event.clientY };
  });
  stage.addEventListener("pointercancel", () => {
    start = null;
  });
  stage.addEventListener("pointerup", (event) => {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      stage.suppressDishClick = true;
      stage.moveDish(dx < 0 ? 1 : -1);
      setTimeout(() => {
        stage.suppressDishClick = false;
      }, 0);
    }
  });
  stage.addEventListener(
    "click",
    (event) => {
      if (stage.suppressDishClick) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
}
async function initialize() {
  if (demo) {
    Object.assign(state, {
      items: fixture.items,
      categories: fixture.categories,
      faqs: fixture.faqs,
      total: fixture.items.length,
      store: {
        orderTypes: ["PICKUP", "DELIVERY"],
        paymentMethods: ["CASH"],
        currency: "MAD",
        delivery: { enabled: true, cities: ["Casablanca"], fee: "15.00" },
      },
    });
    return;
  }
  try {
    const [store, categories, result, faqs] = await Promise.all([
      api("/store"),
      api("/menu/categories"),
      loadAllMenu(),
      api("/faqs?locale=fr"),
    ]);
    Object.assign(state, {
      store,
      categories,
      items: result.items,
      total: result.total,
      faqs,
      offline: "",
    });
  } catch (error) {
    state.offline = error.message;
  }
  if (sessionStorage.getItem("chhiwa.token")) {
    try {
      state.user = await api("/auth/me");
    } catch {
      state.user = null;
    }
  }
}
async function getItem(id) {
  const known = state.items.find((item) => item.id === id);
  return (
    known ||
    (demo
      ? null
      : api(`/menu/items/${encodeURIComponent(id)}`).then(withMenuImage))
  );
}
const apiUnavailable = () =>
  note(
    state.offline ||
      "Le catalogue est vide. Ajoutez des plats depuis l’espace équipe.",
  ) +
  `<div class="actions">${btn("Réessayer", "retry")}<a class="btn secondary" href="?demo=1">Voir la démonstration</a></div>`;
function home() {
  return `<div class="hero"><div>${title("Bonjour les gourmands / مرحبا", "C’est l’heure<br>de se régaler.", "Un tajine qui mijote. Une table qui rassemble.<br>Vos envies, notre cuisine. Bessaha !")}<div class="actions">${link("/menu", "Explorer la carte ↗", "btn")}${link("/story", "Notre histoire ↓", "text-link")}</div><div class="hero-greeter"><div class="mascot-performer"><img class="greeting-tajine" src="/assets/mascot.png" alt="Notre tajine souriant"><span class="mascot-ground" aria-hidden="true"></span></div><p class="mascot-bubble">Bessaha !<span>Une bonne dose de bonheur.</span></p></div></div>${homeHeroStage()}</div><div class="promise"><span>100% Beldi</span><span>✦</span><span>Généreux par nature</span><span>✦</span><span>À partager !</span></div><section class="section"><div class="section-head"><h2>Les chouchous de la maison.</h2>${link("/menu", "Toute la carte ↗", "text-link")}</div><div class="dish-carousel" id="menu-dishes" role="region" aria-label="Les chouchous animés" tabindex="0">${state.items.map(dish).join("")}</div>${!state.items.length ? apiUnavailable() : ""}</section>${fullCatalog(state.items, "home-menu")}${callout()}<section class="section split equal"><div>${title("De notre cuisine à votre table", "Comme à la maison.<br>En plus chhiwa.")}<p class="lead">Le parfum des épices. Le temps d’un plat qui mijote. Et le plaisir de se retrouver.</p></div><div class="stack">${[
    ["01", "Des recettes qui ont une histoire"],
    ["02", "Le temps de bien faire"],
    ["03", "Le plaisir, ça se partage"],
  ]
    .map(
      ([n, s]) =>
        `<div><p class="eyebrow">${n} / Notre cuisine</p><h3>${s}</h3></div>`,
    )
    .join(
      "",
    )}</div></section><section class="section"><h2>Une petite question avant de goûter ?</h2>${faqList()}${link("/help", "Toutes les réponses ↗", "text-link")}</section>`;
}
const faqList = () =>
  state.faqs
    .map(
      (f) =>
        `<details><summary>${e(f.question)}</summary><p>${e(f.answer)}</p></details>`,
    )
    .join("") || note("Les réponses seront publiées par l’équipe.");
async function menu() {
  let items, total;
  if (demo) {
    items = fixture.items.filter(
      (item) =>
        (!state.category || item.categoryId === state.category) &&
        (!state.vegetarian ||
          item.dietaryTags.some((tag) =>
            ["VEGETARIAN", "VEGAN"].includes(tag),
          )) &&
        `${item.name} ${item.description}`
          .toLowerCase()
          .includes(state.search.toLowerCase()),
    );
    total = items.length;
  } else {
    const filters = {
      ...(state.search ? { search: state.search } : {}),
      ...(state.category ? { categoryId: state.category } : {}),
      ...(state.vegetarian ? { vegetarian: "true" } : {}),
    };
    const result = await loadAllMenu(filters);
    items = result.items;
    total = result.total;
    for (const item of items) {
      if (!state.items.some((i) => i.id === item.id)) state.items.push(item);
    }
  }
  return `${title("La carte", "Alors, qu’est-ce qui vous fait envie ?", "Des recettes beldi, des assiettes généreuses. Trouvez votre prochain coup de cœur.")}<form data-form="filters" class="search">${field("search", "Rechercher un plat", state.search, "search", 'maxlength="100"')}${select("category", "Catégorie", [["", "Tout goûter"], ...state.categories.map((c) => [c.id, c.name])], state.category)}<label class="check"><input type="checkbox" name="vegetarian" ${state.vegetarian ? "checked" : ""}> Végétarien</label><button class="btn">Rechercher</button></form>${callout()}<div class="section-head"><h2>Les incontournables</h2><span class="muted">${total} plat${total !== 1 ? "s" : ""} et boissons</span></div><div class="menu-browse"><p class="muted">Faites défiler, trouvez votre coup de cœur.</p><div class="actions">${btn("←", "browse-dishes", "secondary small", 'data-direction="-1" aria-label="Plats précédents" aria-controls="menu-dishes"')}${btn("→", "browse-dishes", "secondary small", 'data-direction="1" aria-label="Plats suivants" aria-controls="menu-dishes"')}</div></div><div class="dish-carousel" id="menu-dishes" role="region" aria-label="Plats à découvrir" tabindex="0">${items.map(dish).join("")}</div>${!items.length ? empty("Pas encore au menu.", "Essayez un autre mot ou retirez les filtres.", btn("Réinitialiser les filtres", "clear-filters")) : ""}${fullCatalog(items)}${note("Une allergie ? Consultez la fiche et confirmez les risques de traces avec l’équipe.")}`;
}
async function detail(id) {
  const item = await getItem(id);
  if (!item) return notFound();
  return `${link("/menu", "← La carte", "text-link")}<div class="section split equal"><div><img class="photo" src="${e(safeImage(item.imageUrl || "/assets/tajine.png"))}" alt="${e(item.name)}"><div class="filters"><span class="tag">Mijoté avec amour</span>${(item.dietaryTags || []).map((t) => `<span class="tag">${e(t)}</span>`).join("")}</div></div><div>${title("Le chouchou", e(item.name), e(item.description))}<h2 class="price">${money(item.price)}</h2><hr class="line"><h3>Ce qu’il y a dedans</h3><p class="muted">${item.ingredients.map((i) => `${e(i.ingredient.name)}${i.ingredient.isAllergen ? " (allergène)" : ""}`).join(" · ") || "À confirmer avec l’équipe."}</p>${note("Nous ne garantissons pas l’absence d’allergènes ou de traces. Confirmez avec l’équipe avant de commander.")}${form(
    "customize",
    `<input type="hidden" name="id" value="${e(item.id)}"><h3>À votre façon</h3>${item.ingredients
      .filter((i) => i.isOptional)
      .map(
        (i) =>
          `<label class="check"><input type="checkbox" name="excluded" value="${e(i.ingredientId)}">Sans ${e(i.ingredient.name)}</label>`,
      )
      .join(
        "",
      )}${field("quantity", "Quantité", "1", "number", 'min="1" max="20" required')}${field("notes", "Une petite précision ?", "", "text", 'maxlength="500"')}<p class="muted">Les demandes sont soumises à confirmation en cuisine.</p>`,
    "Ajouter au panier +",
  )}${btn("Une question sur ce plat ?", "open-chat", "secondary small")}</div></div>`;
}
function basketView() {
  return state.cart
    .map(
      (item) =>
        `<article class="basket-item"><img src="${e(safeImage(item.imageUrl || "/assets/tajine.png"))}" alt=""><div class="info"><h3>${e(item.name)}</h3><p class="muted">${e(item.notes || "Recette originale")}${item.excludedIngredientIds.length ? " · Personnalisé" : ""}</p><div class="qty">${btn("−", "quantity", "secondary small", `data-key="${e(item.key)}" data-delta="-1" aria-label="Diminuer ${e(item.name)}"`)}<span>${item.quantity}</span>${btn("+", "quantity", "secondary small", `data-key="${e(item.key)}" data-delta="1" aria-label="Augmenter ${e(item.name)}"`)}</div>${btn("Retirer", "remove", "secondary small", `data-key="${e(item.key)}"`)}</div><span class="price">${money(Number(item.price) * item.quantity)}</span></article>`,
    )
    .join("");
}
function summary(quote, action = "") {
  return `<aside class="box summary"><h3>Le récap gourmand</h3>${state.cart.map((item) => `<div class="row"><span>${e(item.name)} × ${item.quantity}</span></div>`).join("")}<hr class="line"><div class="row"><span>Sous-total</span><strong>${money(quote.subtotal)}</strong></div><div class="row"><span>Livraison</span><strong>${money(quote.deliveryFee)}</strong></div><hr class="line"><div class="row total"><strong>Total</strong><strong class="price">${money(quote.total)}</strong></div><small class="muted">Prix en MAD · taxes comprises</small>${action}</aside>`;
}
function localQuote(type = "PICKUP") {
  const subtotal =
    state.cart.reduce(
      (n, item) => n + Math.round(Number(item.price) * 100) * item.quantity,
      0,
    ) / 100;
  const deliveryFee = type === "DELIVERY" ? 15 : 0;
  return { subtotal, deliveryFee, total: subtotal + deliveryFee };
}
function cart() {
  if (!state.cart.length)
    return empty(
      "Votre panier fait la sieste.",
      "Un petit tajine pour le réveiller ?",
    );
  return `${title("Votre panier", "Le bonheur se prépare.", "Votre récapitulatif est estimatif. Les prix seront confirmés par la cuisine au paiement.")}<div class="split"><div>${basketView()}<div class="section">${link("/menu", "← Continuer à explorer la carte", "text-link")}</div></div>${summary(localQuote(), link("/checkout", "Passer commande →", "btn"))}</div>`;
}
function checkout() {
  if (!state.cart.length) return cart();
  const types = state.store?.orderTypes || [];
  return `${title("Étape 1 / 2", "On vous retrouve où ?", "Connectez-vous ou continuez en invité.")}<div class="split"><div>${!state.user ? `<p>${link("/login", "Se connecter →", "text-link")}</p>` : ""}${form(
    "checkout",
    `${field("customerName", "Prénom et nom", state.user?.name || "", "text", 'required maxlength="160"')}${field("customerPhone", "Téléphone (E.164)", state.user?.phone || "", "tel", 'placeholder="+212600000000" pattern="\\+[1-9][0-9]{7,14}" required')}${select(
      "type",
      "Comment vous régaler ?",
      types.map((t) => [
        t,
        { PICKUP: "À emporter", DELIVERY: "Livraison", DINE_IN: "Sur place" }[
          t
        ],
      ]),
    )}<div id="address-fields" hidden>${field("street", "Adresse", "", "text", 'maxlength="300"')}${field("city", "Ville", "", "text", 'maxlength="100"')}${field("details", "Complément (facultatif)", "", "text", 'maxlength="300"')}</div>${field("notes", "Un mot pour la cuisine ?", "", "text", 'maxlength="1000"')}${note(demo ? "Démonstration : la commande restera locale." : "Les prix, frais et disponibilités seront vérifiés avant confirmation.")}`,
    "Vérifier et continuer →",
  )}</div>${summary(localQuote())}</div>`;
}
function payment() {
  const draft = readJson(sessionStorage, checkoutKey, null);
  if (!draft)
    return empty(
      "Votre commande attend son récap.",
      "Vérifiez le panier avant de continuer.",
      link("/checkout", "Retour au panier de commande", "btn"),
    );
  return `${title("Étape 2 / 2", "On passe à table ?", "Vérifiez les détails avant de confirmer votre commande.")}<div class="split"><div class="stack"><div class="box"><h3>${draft.payload.type === "DELIVERY" ? "Livraison" : "À emporter / sur place"}</h3><p>${e(draft.payload.customerName)} · ${e(draft.payload.customerPhone)}</p>${draft.payload.deliveryAddress ? `<p>${e(draft.payload.deliveryAddress.street)}, ${e(draft.payload.deliveryAddress.city)}</p>` : ""}${link("/checkout", "Modifier", "text-link")}</div><h3>Votre règlement</h3><p class="note">● Espèces ${draft.payload.type === "DELIVERY" ? "à la livraison" : "au retrait / sur place"}</p><p class="muted">Le paiement par carte n’est pas activé. La commande restera non payée jusqu’à confirmation de l’équipe.</p>${form("place-order", '<label class="check"><input name="terms" type="checkbox" required> J’accepte les conditions de commande.</label>', "Confirmer ma commande →")}</div>${summary(draft.quote)}</div>`;
}
async function loadOrder(id) {
  if (demo) return knownOrders().find((o) => o.id === id);
  const local = knownOrders().find((o) => o.id === id);
  return api(`/orders/${encodeURIComponent(id)}`, {
    guest: local?.guest === true,
  });
}
async function tracking(id, confirmed = false) {
  const order = await loadOrder(id);
  if (!order) return notFound();
  return `${title(`Commande #${e(order.orderNumber)}`, confirmed ? "C’est parti en cuisine !" : "Ça mijote pour vous.", confirmed ? "Merci. Votre commande a été reçue." : "Actualisez pour connaître son avancement.")}<div class="split"><div class="stack">${confirmed ? '<img src="/assets/mascot.png" width="170" alt="Le tajine Chhiwa sourit">' : ""}<div class="note"><strong>${statusName(order.status)}</strong><p>Le délai sera confirmé par l’équipe. Aucun délai de livraison automatique n’est garanti.</p></div>${["PENDING", "CONFIRMED", "PREPARING", "READY", "COMPLETED"].map((status) => `<div class="step ${order.status === status ? "active" : ""}"><strong>${statusName(status)}</strong></div>`).join("")}<div class="actions">${btn("Actualiser", "refresh")}${link("/contact", "Besoin d’aide ?", "text-link")}</div></div><aside class="box summary"><h3>Votre commande</h3>${order.items.map((i) => `<div class="row"><span>${e(i.itemName)} × ${i.quantity}</span><strong>${money(i.lineTotal)}</strong></div>`).join("")}<hr class="line"><div class="row total"><strong>Total</strong><strong class="price">${money(order.total)}</strong></div><p class="muted">${order.paymentStatus === "PAID" ? "Paiement reçu" : "À régler en espèces"}</p>${link("/orders", "Mes commandes →", "text-link")}</aside></div>`;
}
function authPage(register = false) {
  return `<div class="auth split equal"><div class="box auth-illustration"><img src="/assets/mascot.png" alt="Notre tajine souriant"><h2>${register ? "Une place pour vous." : "Re-bonjour, vous."}</h2><p class="muted">Vos plats préférés vous attendent.</p></div><div>${title("Votre compte", register ? "Bienvenue à table." : "On se retrouve ?", register ? "Un compte pour retrouver vos commandes." : "Connectez-vous à votre petit coin gourmand.")}${demo ? note("Le mode démo ne crée pas de comptes. Passez au mode connecté pour utiliser l’API.") : ""}${form(register ? "register" : "login", `${register ? field("name", "Prénom et nom", "", "text", 'required maxlength="160"') : ""}${field(register ? "email" : "identifier", register ? "E-mail" : "E-mail ou téléphone", "", register ? "email" : "text", 'required autocomplete="username"')}${field("password", "Mot de passe", "", "password", `required ${register ? 'minlength="12"' : ""} maxlength="128" autocomplete="${register ? "new-password" : "current-password"}"`)}${register ? note("Au moins 12 caractères.") : link("/recovery", "Mot de passe oublié ?", "text-link")}`, register ? "Créer mon compte" : "Se connecter →")}<div class="section">${link(register ? "/login" : "/register", register ? "Déjà à table ? Se connecter" : "Première visite ? Créer un compte", "text-link")}</div>${link("/menu", "Continuer sans compte", "btn secondary")}</div></div>`;
}
async function account() {
  if (!state.user) return authPage();
  return `${title("Mon compte", `Bessaha, ${e(state.user.name.split(" ")[0])}.`, "Votre petit coin à vous.")}<div class="filters">${link("/orders", "Mes commandes", "pill")}${link("/chat", "Mes discussions avec Chhiwa", "pill")}${state.user.role !== "CUSTOMER" ? link("/staff", "Espace équipe", "pill active") : ""}</div><div class="split"><div>${form("profile", `${field("name", "Prénom et nom", state.user.name, "text", 'required maxlength="160"')}${field("phone", "Téléphone", state.user.phone || "", "tel", 'pattern="\\+[1-9][0-9]{7,14}"')}<p class="muted">${e(state.user.email)}</p>`, "Enregistrer les modifications")}<section class="section"><h3>Changer le mot de passe</h3>${form("password", `${field("currentPassword", "Mot de passe actuel", "", "password", 'required autocomplete="current-password"')}${field("newPassword", "Nouveau mot de passe", "", "password", 'required minlength="12" maxlength="128" autocomplete="new-password"')}`, "Enregistrer et me reconnecter")}</section></div><aside class="box"><h3>Vos données</h3><p>Pour l’export ou la suppression de votre compte, contactez l’équipe. Le traitement automatisé n’est pas encore disponible.</p>${link("/privacy", "Comprendre la confidentialité", "text-link")}<hr class="line">${btn("Se déconnecter", "logout")}</aside></div>`;
}
async function orders() {
  let items;
  if (demo) items = knownOrders();
  else if (state.user) items = (await api("/orders?limit=50")).items;
  else items = knownOrders();
  return `${title("Mes commandes", "On remet ça ?", "Retrouvez vos bons moments, passés et à venir.")}${!items.length ? empty("Le premier régal vous attend.", "Vos commandes apparaîtront ici.") : items.map((o) => `<article class="box stack" style="margin:20px 0"><div class="row"><h3>Commande #${e(o.orderNumber)}</h3><span class="status">${statusName(o.status)}</span></div><strong>${money(o.total)}</strong><div class="actions">${link(`/tracking/${o.id}`, "Suivre / voir le détail →", "btn")}${btn("Commander à nouveau", "reorder", "secondary", `data-id="${e(o.id)}"`)}</div></article>`).join("")}${!state.user ? note("Sur cet appareil, seuls les identifiants conservés pendant votre session sont visibles. Connectez-vous pour retrouver vos commandes de compte.") : ""}`;
}
const help = () =>
  `${title("On est là", "Une question, une envie ?", "Trouvez une réponse ou écrivez à notre équipe.")}<div class="split"><section>${faqList()}</section><aside class="box stack"><img src="/assets/mascot.png" width="120" alt=""><h3>Chhiwa vous écoute.</h3><p>La carte, les ingrédients, une idée de repas ? Notre assistant vous guide.</p>${btn("Parler à Chhiwa", "open-chat", "")}${link("/contact", "Contacter l’équipe", "btn secondary")}</aside></div>`;
const story = () =>
  `${title("Notre histoire", "Une grande table.<br>Plein de petites joies.", "Le goût de chez nous, à partager chez vous.")}<div class="split equal section"><div><p class="lead">Le parfum des épices, le temps d’un plat qui mijote, le pain qui passe de main en main. On aime cette cuisine généreuse, celle qui fait parler, sourire et se resservir.</p>${note("Cette histoire de marque est un contenu de présentation fictif pour le projet.")}${link("/menu", "Découvrir la carte ↗", "btn")}</div><img class="photo" src="/assets/couscous.png" alt="Un couscous généreux"></div>`;
const contact = () =>
  `${title("L’équipe Chhiwa", "On vous écoute.", "Pour une commande, une allergie ou une question particulière.")}<div class="split"><div>${note("Le formulaire de contact sera relié à une messagerie lors de la mise en service. Aucun message ne sera prétendu envoyé.")}${demo ? '<div class="box"><h3>Coordonnées fictives</h3><p>12 rue du Soleil, Casablanca<br>12h–22h, tous les jours<br>bonjour@chhiwa.example</p><p class="muted">Adresse de démonstration, ne pas utiliser pour une vraie réservation.</p></div>' : note("Les coordonnées réelles du restaurant restent à configurer.")}</div><aside>${callout()}</aside></div>`;
const privacy = () =>
  `${title("En toute transparence", "Vos informations, vos choix.", "Présentation technique du projet. Texte légal final à valider avant publication.")}<div class="legal stack"><h3>Comptes et commandes</h3><p>Le serveur conserve des coordonnées, des commandes et des empreintes de session. Les mots de passe sont hachés ; ils ne sont jamais affichés.</p><h3>Dans votre navigateur</h3><p>Le panier est conservé en local. Le jeton de connexion, le jeton invité et les références de commande restent dans la session de cet onglet. Ne partagez pas ces jetons.</p><h3>Le chatbot</h3><p>Les messages sont conservés dans la conversation. Si le fournisseur IA est configuré, la question, jusqu’à huit messages récents et des sources publiques du restaurant peuvent lui être envoyés. Les préférences et allergies mentionnées sont conservées dans cette conversation ; une nouvelle conversation repart sans ces informations et supprimer la conversation efface sa mémoire. L’assistant ne modifie pas votre panier et ne garantit pas l’absence d’allergènes.</p><h3>Vos actions</h3><p>Vous pouvez vous déconnecter et supprimer vos conversations. Les procédures de conservation, d’export et de suppression de compte restent à définir avec le restaurant.</p></div>`;
const terms = () =>
  `${title("Les bonnes règles", "Conditions de commande", "Document de travail à faire valider avant publication.")}<div class="legal stack"><p>Les prix et disponibilités sont confirmés par le serveur avant l’envoi de la commande. Une demande particulière doit être confirmée par l’équipe.</p><p>Seuls les moyens et modes proposés par le serveur sont actifs. Une modification ou une annulation dépend de l’avancement de la préparation. Aucun remboursement automatique n’est implémenté.</p>${note("En mode démo, les prix, horaires et coordonnées sont fictifs et aucune commande réelle n’est transmise.")}</div>`;
const recovery = () =>
  `${title("Mot de passe oublié", "On vous aide.", "La récupération par e-mail n’est pas activée.")}<div class="legal">${note("Aucun e-mail ne sera prétendu envoyé. Le service de messagerie et les jetons de réinitialisation doivent être implémentés avant activation.")}${link("/login", "← Retour à la connexion", "btn secondary")}</div>`;
const notFound = () =>
  empty(
    "Cette page a filé en cuisine.",
    "La page demandée n’existe pas.",
    link("/", "Retour à l’accueil", "btn"),
  );

function chatContent() {
  return `<div class="chat-head"><img src="/assets/mascot.png" alt=""><div class="identity"><strong>Chhiwa</strong><br><small>M3ak bach tkhtar · assistant</small></div>${btn("Nouveau", "new-chat", "secondary small")}${state.chatOpen ? '<button class="icon-btn" data-action="close-chat" aria-label="Fermer le chatbot">×</button>' : ""}</div><div class="chat-scroll" role="log" aria-live="polite">${!state.messages.length ? `<img src="/assets/mascot.png" width="110" alt=""><h2>Salam! Ana Chhiwa.</h2><p>Chno chahiti lyoum? Goul lia l-budget w ila 3ndek chi allergie. N9der nhder m3ak b darija.</p><div class="stack">${btn("Un plat végétarien 🌿", "suggest", "secondary", `data-text="Un plat végétarien"`)}${btn("Aidez-moi à choisir 🍽", "suggest", "secondary", `data-text="Aide-moi à choisir un plat"`)}${btn("Vos horaires ?", "suggest", "secondary", `data-text="À quelle heure ouvrez-vous et fermez-vous ?"`)}${btn("J’ai une allergie", "suggest", "secondary", `data-text="J’ai une allergie"`)}</div>` : ""}${state.messages.map((m) => `<div class="bubble ${m.role === "USER" ? "user" : ""}"><small>${m.role === "USER" ? "Vous" : "Chhiwa"}</small>${e(m.content)}</div>${m.metadata?.recommendations?.length ? `<div class="chat-picks">${m.metadata.recommendations.map(p => link(`/dish/${encodeURIComponent(p.id)}`, `<strong>${e(p.name)}</strong><span>${money(p.price)} · Voir le plat ↗</span>`, "chat-pick")).join("")}</div>` : ""}${m.metadata?.sources?.length ? `<div class="sources">${m.metadata.sources.map((s) => link(s.type === "MENU_ITEM" ? `/dish/${s.id}` : "/help", `Source : ${e(s.title)} ↗`)).join("")}</div>` : ""}`).join("")}${state.chatBusy ? '<p class="muted">Chhiwa kaychof l-menu…</p>' : ""}<div id="chat-error" class="error note" role="alert"></div></div><div class="chat-compose">${state.chatPending && !state.chatBusy ? btn("Réessayer le message", "retry-message", "secondary small") : ""}<form data-form="chat"><label class="skip" for="chat-input">Votre message</label><input id="chat-input" name="content" placeholder="Kteb b darija, français, العربية…" maxlength="2000" required ${state.chatBusy ? "disabled" : ""}><button class="btn small" aria-label="Envoyer le message" ${state.chatBusy ? "disabled" : ""}>↑</button></form><p>Chhiwa y9der yghlet. Ila 3ndek allergie, t2ekked m3a l-equipe.</p></div>`;
}
function redrawChat() {
  for (const node of document.querySelectorAll(".chat-surface"))
    node.innerHTML = chatContent();
  document
    .querySelectorAll(".chat-scroll")
    .forEach((node) => (node.scrollTop = node.scrollHeight));
}
async function chatPage() {
  let history = "";
  if (state.user && !demo) {
    const result = await api("/chatbot/conversations?limit=50");
    history = `<details><summary>Mes discussions (${result.total})</summary>${result.items.map((c) => `<div class="row"><button class="pill" data-action="load-chat" data-id="${e(c.id)}">${e(c.title || "Nouvelle discussion")}</button>${btn("Supprimer", "delete-chat", "secondary small", `data-id="${e(c.id)}"`)}</div>`).join("")}</details>`;
  }
  return `${title("Votre assistant", "Parlons de votre prochaine bouchée.", "Des réponses ancrées dans la carte, des sources à consulter.")}${history}<div class="chat-page chat-surface">${chatContent()}</div>`;
}

const staffSections = [
  ["", "Vue d’ensemble"],
  ["orders", "Commandes"],
  ["menu", "La carte"],
  ["categories", "Catégories"],
  ["ingredients", "Ingrédients"],
  ["faqs", "FAQ"],
  ["knowledge", "Base de connaissances"],
  ["users", "Utilisateurs"],
  ["settings", "Réglages"],
];
function table(headers, rows) {
  return `<div class="table-scroll"><table><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
async function staff(path) {
  if (!state.user) return authPage();
  if (!["ADMIN", "STAFF"].includes(state.user.role))
    return empty(
      "Cette page est réservée à l’équipe.",
      "Votre compte ne dispose pas de cet accès.",
      link("/", "Retour à l’accueil", "btn"),
    );
  const section = path[1] || "";
  let content = "";
  if (section === "") {
    const d = await api("/staff/dashboard");
    content = `${title("Bonjour l’équipe", "À vos tabliers.", "Le service en un regard · journée UTC")}<div class="metrics"><div class="box">Total encaissé<strong>${money(d.collectedTotal)}</strong></div><div class="box">Plats indisponibles<strong>${d.unavailableDishes}</strong></div><div class="box">Commandes du jour<strong>${d.statuses.reduce((n, s) => n + s._count, 0)}</strong></div></div><section class="section">${link("/staff/orders", "Voir toutes les commandes →", "btn")}</section>`;
  }
  if (section === "orders" && !path[2]) {
    const result = await api("/staff/orders?limit=50");
    content =
      title("Le service", "Chaque commande compte.") +
      table(
        ["Commande", "Client", "État", "Total", ""],
        result.items.map((o) => [
          `#${e(o.orderNumber)}`,
          e(o.customerName),
          statusName(o.status),
          money(o.total),
          link(`/staff/orders/${o.id}`, "Ouvrir →", "text-link"),
        ]),
      ) +
      note(`${result.total} commandes · les 50 plus récentes sont affichées.`);
  }
  if (section === "orders" && path[2]) {
    const o = await api(`/staff/orders/${encodeURIComponent(path[2])}`);
    content =
      title(`Commande #${e(o.orderNumber)}`, statusName(o.status)) +
      `<div class="box stack"><p>${e(o.customerName)} · ${e(o.customerPhone)}</p><p>${e(o.type)} · ${money(o.total)} · ${e(o.paymentStatus)}</p>${o.deliveryAddress ? `<p>${e(o.deliveryAddress.street)}, ${e(o.deliveryAddress.city)}</p>` : ""}${o.items.map((i) => `<p>${e(i.itemName)} × ${i.quantity} · ${money(i.lineTotal)}<br>${e(i.notes || "")}</p>`).join("")}<p>${e(o.notes || "Aucune note pour la cuisine.")}</p><div class="actions">${nextStatus(o.status) ? btn(`Marquer ${statusName(nextStatus(o.status))}`, "staff-status", "", `data-id="${e(o.id)}" data-current="${e(o.status)}" data-next="${nextStatus(o.status)}"`) : ""}${o.paymentStatus === "UNPAID" && ["CONFIRMED", "PREPARING", "READY"].includes(o.status) ? btn("Confirmer les espèces reçues", "cash", "secondary", `data-id="${e(o.id)}"`) : ""}${["PENDING", "CONFIRMED"].includes(o.status) && o.paymentStatus === "UNPAID" ? btn("Annuler la commande", "staff-status", "secondary", `data-id="${e(o.id)}" data-current="${e(o.status)}" data-next="CANCELLED"`) : ""}</div></div>`;
  }
  if (section === "menu") {
    if (path[2]) {
      const categories = await api("/staff/categories");
      const ingredients = await api("/staff/ingredients");
      const item =
        path[2] === "new"
          ? {}
          : await api(`/staff/menu/items/${encodeURIComponent(path[2])}`);
      state.editingItem = item;
      content =
        title("La carte", item.id ? "Modifier le plat" : "Nouveau plat") +
        form(
          "staff-item",
          `<input type="hidden" name="id" value="${e(item.id || "")}">${field("name", "Nom", item.name || "", "text", 'required maxlength="160"')}${field("slug", "Slug", item.slug || "", "text", 'required pattern="[a-z0-9]+(-[a-z0-9]+)*"')}${select(
            "categoryId",
            "Catégorie",
            categories.map((c) => [c.id, c.name]),
            item.categoryId,
          )}${field("description", "Description", item.description || "")}${field("price", "Prix (MAD)", item.price ? Number(item.price).toFixed(2) : "0.00", "text", 'required pattern="[0-9]{1,6}\\.[0-9]{2}"')}${field("imageUrl", "Photo HTTPS (facultatif)", item.imageUrl || "", "url")}<label class="check"><input type="checkbox" name="isAvailable" ${item.isAvailable !== false ? "checked" : ""}>Disponible</label><label class="check"><input type="checkbox" name="vegetarian" ${item.dietaryTags?.includes("VEGETARIAN") ? "checked" : ""}>Végétarien — information vérifiée par l’équipe</label><label class="check"><input type="checkbox" name="vegan" ${item.dietaryTags?.includes("VEGAN") ? "checked" : ""}>Vegan — information vérifiée par l’équipe</label><h3>Ingrédients</h3>${ingredients
            .map((i) => {
              const current = item.ingredients?.find(
                (l) => l.ingredientId === i.id,
              );
              return `<div class="row"><label class="check"><input type="checkbox" name="ingredient" value="${e(i.id)}" ${current ? "checked" : ""}>${e(i.name)}</label><label class="check"><input type="checkbox" name="optional" value="${e(i.id)}" ${current?.isOptional ? "checked" : ""}>Retirable</label></div>`;
            })
            .join("")}`,
          "Enregistrer le plat",
        );
    } else {
      const result = await api("/staff/menu/items?limit=50");
      content =
        title("La carte", "Le goût, à jour.") +
        link("/staff/menu/new", "+ Ajouter un plat", "btn") +
        table(
          ["Plat", "Prix", "Disponibilité", ""],
          result.items.map((i) => [
            e(i.name),
            money(i.price),
            i.isAvailable ? "Disponible" : "Masqué",
            `${link(`/staff/menu/${i.id}`, "Modifier →", "text-link")} ${btn(i.isAvailable ? "Masquer" : "Afficher", "availability", "secondary small", `data-id="${e(i.id)}" data-value="${!i.isAvailable}"`)} `,
          ]),
        );
    }
  }
  if (["categories", "ingredients", "faqs"].includes(section)) {
    const result = await api(
      `/staff/${section}${section === "faqs" ? "?limit=50" : ""}`,
    );
    const list = result.items || result;
    content =
      title(
        "Le contenu",
        {
          categories: "Catégories & ordre",
          ingredients: "Ingrédients & allergènes",
          faqs: "Les bonnes réponses",
        }[section],
      ) +
      `<div class="stack">${list.map((item) => `<details><summary>${e(item.name || item.question)}</summary>${editor(section, item)}</details>`).join("")}<details><summary>+ Ajouter une entrée</summary>${editor(section, {})}</details></div>`;
  }
  if (section === "knowledge") {
    const result = await api("/staff/menu/items?limit=50");
    const faq = await api("/staff/faqs?limit=50");
    content =
      title("Le savoir de Chhiwa", "Des réponses qui restent fraîches.") +
      note(
        "Le chatbot lit actuellement le menu et les FAQ en direct. La synchronisation prépare les chunks ; les embeddings et l’import PDF ne sont pas encore automatisés.",
      ) +
      form(
        "sync",
        `<h3>Choisir les sources</h3>${result.items.map((i) => `<label class="check"><input type="checkbox" name="menuItemIds" value="${e(i.id)}">${e(i.name)}</label>`).join("")}${faq.items.map((i) => `<label class="check"><input type="checkbox" name="faqIds" value="${e(i.id)}">${e(i.question)}</label>`).join("")}`,
        "Synchroniser les sources",
      );
  }
  if (section === "users") {
    if (state.user.role !== "ADMIN")
      content = note("Accès administrateur requis.");
    else {
      const result = await api("/staff/users?limit=50");
      content =
        title("Qui fait quoi", "Une équipe bien organisée.") +
        result.items
          .map(
            (u) =>
              `<div class="box" style="margin:15px 0"><h3>${e(u.name)}</h3><p>${e(u.email)}</p>${form(
                "access",
                `<input type="hidden" name="id" value="${e(u.id)}">${select(
                  "role",
                  "Rôle",
                  [
                    ["CUSTOMER", "Client"],
                    ["STAFF", "Équipe"],
                    ["ADMIN", "Administrateur"],
                  ],
                  u.role,
                )}<label class="check"><input type="checkbox" name="isActive" ${u.isActive ? "checked" : ""}>Compte actif</label>`,
                "Confirmer les droits",
              )}</div>`,
          )
          .join("");
    }
  }
  if (section === "settings")
    content =
      title("Le fonctionnement", "Les petits détails importants.") +
      note(
        "Les réglages sont gérés côté serveur. L’enregistrement persistant depuis l’interface n’est pas encore disponible.",
      ) +
      `<div class="box"><p>Devise : ${e(state.store?.currency || "MAD")}</p><p>Paiement : espèces</p><p>Livraison : ${state.store?.delivery?.enabled ? "activée" : "désactivée"}</p><p>Réglez les zones, frais et identifiants du fournisseur dans l’environnement serveur.</p></div>`;
  return `<div class="admin"><aside class="sidebar" aria-label="Espace équipe">${staffSections.map(([p, n]) => link(`/staff${p ? "/" + p : ""}`, n, p === section ? "active" : "")).join("")}</aside><section>${content || notFound()}</section></div>`;
}
function editor(kind, item) {
  const hidden = `<input type="hidden" name="id" value="${e(item.id || "")}"><input type="hidden" name="kind" value="${kind}">`;
  let fields;
  if (kind === "categories")
    fields = `${field("name", "Nom", item.name || "", "text", "required")}${field("slug", "Slug", item.slug || "", "text", "required")}${field("sortOrder", "Ordre", item.sortOrder || 0, "number", 'min="0" max="10000"')}<label class="check"><input type="checkbox" name="isActive" ${item.isActive !== false ? "checked" : ""}>Active</label>`;
  else if (kind === "ingredients")
    fields = `${field("name", "Nom", item.name || "", "text", "required")}<label class="check"><input type="checkbox" name="isAllergen" ${item.isAllergen ? "checked" : ""}>Allergène identifié</label>`;
  else
    fields = `${field("question", "Question", item.question || "", "text", 'required maxlength="500"')}<label class="field">Réponse<textarea name="answer" required maxlength="6000">${e(item.answer || "")}</textarea></label>${select(
      "locale",
      "Langue",
      [
        ["fr", "Français"],
        ["ar", "Arabe"],
        ["en", "Anglais"],
      ],
      item.locale || "fr",
    )}<label class="check"><input type="checkbox" name="isPublished" ${item.isPublished ? "checked" : ""}>Publiée</label>`;
  return form("content", hidden + fields);
}

async function page() {
  const p = route().split("/").filter(Boolean);
  if (!p.length) return home();
  if (p[0] === "menu") return menu();
  if (p[0] === "dish") return detail(p[1]);
  if (p[0] === "cart") return cart();
  if (p[0] === "checkout") return checkout();
  if (p[0] === "payment") return payment();
  if (p[0] === "confirmed") return tracking(p[1], true);
  if (p[0] === "tracking") return tracking(p[1]);
  if (p[0] === "login") return authPage();
  if (p[0] === "register") return authPage(true);
  if (p[0] === "account") return account();
  if (p[0] === "orders") return orders();
  if (p[0] === "help") return help();
  if (p[0] === "story") return story();
  if (p[0] === "contact") return contact();
  if (p[0] === "privacy") return privacy();
  if (p[0] === "terms") return terms();
  if (p[0] === "recovery") return recovery();
  if (p[0] === "chat") return chatPage();
  if (p[0] === "staff") return staff(p);
  return notFound();
}
async function render() {
  disposeDishMotion();
  disposeHeroMotion();
  const id = ++renderId;
  app.innerHTML =
    header() +
    `<main id="main" class="wrap page" tabindex="-1"><div class="loading"><div class="loader"></div>Un instant, ça mijote…</div></main>` +
    footer();
  try {
    const html = await page();
    if (id !== renderId) return;
    document.querySelector("#main").innerHTML = html;
    initializeDishMotion();
    initializeHeroMotion();
  } catch (error) {
    if (id !== renderId) return;
    document.querySelector("#main").innerHTML =
      title("Une petite pause", "On reprend ensemble ?") +
      note(
        error.status === 404
          ? "Cette ressource est introuvable ou privée."
          : error.message,
        "error",
      ) +
      `<div class="actions">${btn("Réessayer", "refresh")}${link("/", "Retour à l’accueil", "btn secondary")}${!demo ? '<a class="text-link" href="?demo=1">Voir la démonstration</a>' : ""}</div>`;
  }
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    if (a.getAttribute("href") === "#" + route())
      a.setAttribute("aria-current", "page");
  });
  if (state.chatOpen) mountChat();
}
function mountChat() {
  document.querySelector("#chat-overlay")?.remove();
  if (!state.chatOpen) return;
  const node = document.createElement("div");
  node.id = "chat-overlay";
  node.innerHTML = `<div class="drawer-backdrop" data-action="close-chat"></div><section role="dialog" aria-modal="true" aria-label="Assistant Chhiwa" class="drawer chat-surface">${chatContent()}</section>`;
  document.body.append(node);
  node.querySelector("#chat-input")?.focus();
}
async function sendMessage(content) {
  if (state.chatBusy) return;
  if (!state.chatPending)
    state.chatPending = {
      requestKey: crypto.randomUUID(),
      expectedVersion: state.chat?.version || 0,
      content,
    };
  state.chatBusy = true;
  redrawChat();
  try {
    if (!state.chat)
      state.chat = demo
        ? { id: "demo", version: 0 }
        : await api("/chatbot/conversations", {
            method: "POST",
            body: { locale: "fr" },
          });
    let result;
    if (demo) {
      const previous = state.messages.filter(m => m.role === "ASSISTANT").at(-1)?.metadata?.preferences;
      const reply = respond(content, fixture.items, fixture.faqs, previous, state.messages.at(-1)?.metadata?.locale || "fr");
      result = {
        message: {
          role: "ASSISTANT",
          content: reply.answer,
          metadata: {
            preferences: reply.memory,
            locale: reply.locale,
            sources: reply.sources,
            recommendations: reply.recommendations,
            handoff: reply.handoff,
          },
        },
        version: state.chat.version + 1,
      };
    } else
      result = await api(`/chatbot/conversations/${state.chat.id}/messages`, {
        method: "POST",
        body: state.chatPending,
      });
    state.messages.push(
      { role: "USER", content: state.chatPending.content },
      result.message,
    );
    state.chat.version = result.version;
    state.chatPending = null;
  } catch (error) {
    state.chatBusy = false;
    redrawChat();
    document
      .querySelectorAll("#chat-error")
      .forEach((node) => (node.textContent = error.message));
    return;
  }
  state.chatBusy = false;
  redrawChat();
}
async function add(item, quantity = 1, notes = "", excludedIngredientIds = []) {
  const key = JSON.stringify([
    item.id,
    notes,
    [...excludedIngredientIds].sort(),
  ]);
  const existing = state.cart.find((line) => line.key === key);
  if (existing) existing.quantity = Math.min(20, existing.quantity + quantity);
  else {
    if (state.cart.length >= 50)
      throw new Error("Votre panier contient déjà 50 lignes.");
    state.cart.push({
      key,
      menuItemId: item.id,
      name: item.name,
      price: item.price,
      imageUrl: item.imageUrl,
      quantity,
      notes,
      excludedIngredientIds,
    });
  }
  saveCart();
  toast("✓ Ajouté au panier");
  await render();
}
document.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || target.disabled) return;
  const action = target.dataset.action;
  try {
    if (action === "nav") {
      const nav = document.querySelector("#navigation");
      nav.classList.toggle("open");
      target.setAttribute(
        "aria-expanded",
        String(nav.classList.contains("open")),
      );
      return;
    }
    if (action === "open-chat") {
      lastFocus = target;
      state.chatOpen = true;
      mountChat();
      return;
    }
    if (action === "close-chat") {
      state.chatOpen = false;
      document.querySelector("#chat-overlay")?.remove();
      lastFocus?.focus();
      return;
    }
    if (action === "new-chat") {
      if (state.chatBusy) return;
      state.chat = null;
      state.messages = [];
      state.chatPending = null;
      redrawChat();
      return;
    }
    if (action === "suggest") {
      await sendMessage(target.dataset.text);
      return;
    }
    if (action === "retry-message") {
      await sendMessage(state.chatPending.content);
      return;
    }
    if (action === "retry") {
      await initialize();
      return render();
    }
    if (action === "refresh") return render();
    if (action === "catalog-category") {
      event.preventDefault();
      document.getElementById(target.dataset.target)?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
      return;
    }
    if (action === "browse-dishes") {
      const list = document.getElementById("menu-dishes");
      await list?.moveDish?.(Number(target.dataset.direction));
      return;
    }
    if (action === "add") {
      const item = await getItem(target.dataset.id);
      return add(item);
    }
    if (action === "quantity") {
      state.cart = changeQuantity(
        state.cart,
        target.dataset.key,
        Number(target.dataset.delta),
      );
      saveCart();
      return render();
    }
    if (action === "remove") {
      state.cart = state.cart.filter((item) => item.key !== target.dataset.key);
      saveCart();
      return render();
    }
    if (action === "clear-filters") {
      Object.assign(state, {
        search: "",
        category: "",
        vegetarian: false,
        offset: 0,
      });
      return render();
    }
    if (action === "next" || action === "previous") {
      state.offset = Math.max(0, state.offset + (action === "next" ? 12 : -12));
      return render();
    }
    if (action === "logout") {
      const revocation = api("/auth/logout", { method: "POST" });
      sessionStorage.removeItem("chhiwa.token");
      state.user = null;
      state.chat = null;
      state.messages = [];
      go("/login");
      await revocation;
      return;
    }
    if (action === "load-chat") {
      const c = await api(
        `/chatbot/conversations/${target.dataset.id}?limit=50`,
      );
      state.chat = { id: c.id, version: c.version };
      state.messages = c.messages;
      state.chatPending = null;
      return render();
    }
    if (action === "delete-chat") {
      if (!confirm("Effacer définitivement cette discussion ?")) return;
      await api(`/chatbot/conversations/${target.dataset.id}`, {
        method: "DELETE",
      });
      if (state.chat?.id === target.dataset.id) {
        state.chat = null;
        state.messages = [];
      }
      return render();
    }
    if (action === "reorder") {
      const o = await loadOrder(target.dataset.id);
      const unresolved = o.items.filter((i) => !i.menuItemId);
      if (unresolved.length)
        throw new Error(
          "Certains plats ne sont plus au menu. Choisissez depuis la carte.",
        );
      for (const i of o.items) {
        const item = await getItem(i.menuItemId);
        if (!item) throw new Error("Un plat est indisponible.");
        await add(item, Math.min(i.quantity, 20));
      }
      go("/cart");
      return;
    }
    if (action === "availability") {
      target.disabled = true;
      await api(`/staff/menu/items/${target.dataset.id}/availability`, {
        method: "PATCH",
        body: { isAvailable: target.dataset.value === "true" },
      });
      return render();
    }
    if (action === "staff-status") {
      if (!confirm(`Confirmer : ${statusName(target.dataset.next)} ?`)) return;
      target.disabled = true;
      await api(`/staff/orders/${target.dataset.id}/status`, {
        method: "PATCH",
        body: {
          expectedStatus: target.dataset.current,
          status: target.dataset.next,
        },
      });
      return render();
    }
    if (action === "cash") {
      if (!confirm("Confirmer que les espèces ont réellement été reçues ?"))
        return;
      target.disabled = true;
      await api(`/staff/orders/${target.dataset.id}/collect-cash`, {
        method: "POST",
      });
      return render();
    }
  } catch (error) {
    toast(error.message);
    target.disabled = false;
  }
});
document.addEventListener("change", (event) => {
  if (event.target.name === "type") {
    const block = document.querySelector("#address-fields");
    if (block) {
      block.hidden = event.target.value !== "DELIVERY";
      block
        .querySelectorAll("[name=street],[name=city]")
        .forEach((input) => (input.required = !block.hidden));
    }
  }
});
document.addEventListener("submit", async (event) => {
  const node = event.target.closest("form[data-form]");
  if (!node) return;
  event.preventDefault();
  const data = new FormData(node),
    get = (name) => String(data.get(name) || "").trim();
  const action = node.dataset.form;
  const submit = node.querySelector("[type=submit],button");
  if (submit?.disabled) return;
  if (submit) submit.disabled = true;
  const err = node.querySelector(".form-error");
  if (err) err.textContent = "";
  try {
    if (action === "filters") {
      Object.assign(state, {
        search: get("search"),
        category: get("category"),
        vegetarian: data.has("vegetarian"),
        offset: 0,
      });
      await render();
    }
    if (action === "customize") {
      const item = await getItem(get("id"));
      await add(
        item,
        Number(get("quantity")),
        get("notes"),
        data.getAll("excluded"),
      );
    }
    if (action === "login" || action === "register") {
      if (demo)
        throw new Error(
          "Passez au mode connecté pour utiliser un vrai compte.",
        );
      const result = await api(`/auth/${action}`, {
        method: "POST",
        body:
          action === "login"
            ? {
                identifier: get("identifier"),
                password: String(data.get("password")),
              }
            : {
                name: get("name"),
                email: get("email"),
                password: String(data.get("password")),
              },
      });
      sessionStorage.setItem("chhiwa.token", result.token);
      state.user = result.user;
      state.chat = null;
      state.messages = [];
      go("/account");
    }
    if (action === "profile") {
      state.user = await api("/auth/me", {
        method: "PATCH",
        body: {
          name: get("name"),
          ...(get("phone") ? { phone: get("phone") } : {}),
        },
      });
      toast("✓ Vos informations sont enregistrées.");
      await render();
    }
    if (action === "password") {
      await api("/auth/password", {
        method: "POST",
        body: {
          currentPassword: String(data.get("currentPassword")),
          newPassword: String(data.get("newPassword")),
        },
      });
      sessionStorage.removeItem("chhiwa.token");
      state.user = null;
      toast("Mot de passe changé. Reconnectez-vous.");
      go("/login");
    }
    if (action === "checkout") {
      const type = get("type");
      const basket = {
        type,
        items: basketItems(state.cart),
        ...(type === "DELIVERY"
          ? {
              deliveryAddress: {
                street: get("street"),
                city: get("city"),
                ...(get("details") ? { details: get("details") } : {}),
              },
            }
          : {}),
      };
      const quote = demo
        ? localQuote(type)
        : await api("/checkout/quote", { method: "POST", body: basket });
      const payload = {
        ...basket,
        checkoutKey: crypto.randomUUID(),
        customerName: get("customerName"),
        customerPhone: get("customerPhone"),
        expectedTotal: Number(quote.total).toFixed(2),
        ...(get("notes") ? { notes: get("notes") } : {}),
      };
      sessionStorage.setItem(checkoutKey, JSON.stringify({ payload, quote }));
      go("/payment");
    }
    if (action === "place-order") {
      const draft = readJson(sessionStorage, checkoutKey, null);
      if (!draft) throw new Error("Vérifiez votre panier à nouveau.");
      const order = demo
        ? {
            ...draft.quote,
            id: crypto.randomUUID(),
            orderNumber: "DEMO-" + Date.now().toString().slice(-6),
            status: "PENDING",
            paymentStatus: "UNPAID",
            items: state.cart.map((i) => ({
              menuItemId: i.menuItemId,
              itemName: i.name,
              quantity: i.quantity,
              lineTotal: Number(i.price) * i.quantity,
            })),
          }
        : await api("/orders", { method: "POST", body: draft.payload });
      saveOrders([
        ...knownOrders().filter((o) => o.id !== order.id),
        { ...order, guest: !state.user },
      ]);
      state.cart = [];
      saveCart();
      go(`/confirmed/${order.id}`);
    }
    if (action === "chat") {
      const content = get("content");
      if (!content) return;
      if (!state.chatPending || state.chatPending.content === content)
        await sendMessage(content);
      else
        throw new Error(
          "Réessayez ou démarrez une nouvelle discussion avant un autre message.",
        );
    }
    if (action === "content") {
      const kind = get("kind"),
        id = get("id");
      const body =
        kind === "categories"
          ? {
              name: get("name"),
              slug: get("slug"),
              sortOrder: Number(get("sortOrder")),
              isActive: data.has("isActive"),
            }
          : kind === "ingredients"
            ? { name: get("name"), isAllergen: data.has("isAllergen") }
            : {
                question: get("question"),
                answer: get("answer"),
                locale: get("locale"),
                isPublished: data.has("isPublished"),
              };
      await api(`/staff/${kind}${id ? "/" + id : ""}`, {
        method: id ? "PUT" : "POST",
        body,
      });
      toast("✓ Contenu enregistré");
      await render();
    }
    if (action === "staff-item") {
      const id = get("id");
      await api(`/staff/menu/items${id ? "/" + id : ""}`, {
        method: id ? "PUT" : "POST",
        body: {
          name: get("name"),
          slug: get("slug"),
          categoryId: get("categoryId"),
          description: get("description"),
          price: get("price"),
          currency: "MAD",
          ...(get("imageUrl") ? { imageUrl: get("imageUrl") } : {}),
          isAvailable: data.has("isAvailable"),
          dietaryTags: [
            ...(data.has("vegetarian") ? ["VEGETARIAN"] : []),
            ...(data.has("vegan") ? ["VEGAN"] : []),
          ],
          ingredients: data.getAll("ingredient").map((ingredientId) => {
            const previous = state.editingItem?.ingredients?.find(
              (i) => i.ingredientId === ingredientId,
            );
            return {
              ingredientId,
              isOptional: data.getAll("optional").includes(ingredientId),
              ...(previous?.quantity ? { quantity: previous.quantity } : {}),
              ...(previous?.unit ? { unit: previous.unit } : {}),
            };
          }),
        },
      });
      toast("✓ Plat enregistré");
      go("/staff/menu");
    }
    if (action === "sync") {
      await api("/staff/knowledge/synchronize", {
        method: "POST",
        body: {
          menuItemIds: data.getAll("menuItemIds"),
          faqIds: data.getAll("faqIds"),
        },
      });
      toast("✓ Sources synchronisées");
    }
    if (action === "access") {
      if (
        !confirm(
          "Confirmer le changement de droits ? Les sessions de cette personne seront révoquées.",
        )
      )
        return;
      await api(`/staff/users/${get("id")}/access`, {
        method: "PATCH",
        body: { role: get("role"), isActive: data.has("isActive") },
      });
      toast("✓ Accès enregistré");
      await render();
    }
  } catch (error) {
    if (err) {
      err.textContent = error.message;
      err.scrollIntoView({ block: "center", behavior: "smooth" });
    } else toast(error.message);
  } finally {
    if (submit) submit.disabled = false;
  }
});
document.addEventListener("keydown", (event) => {
  if (!state.chatOpen) return;
  if (event.key === "Escape") {
    state.chatOpen = false;
    document.querySelector("#chat-overlay")?.remove();
    lastFocus?.focus();
  }
  if (event.key === "Tab") {
    const focusable = [
      ...document.querySelectorAll(
        ".drawer button:not(:disabled),.drawer input:not(:disabled),.drawer a",
      ),
    ];
    const first = focusable[0],
      last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
});
document.addEventListener(
  "error",
  (event) => {
    const image = event.target;
    if (
      image instanceof HTMLImageElement &&
      !image.src.endsWith("/assets/mascot.png")
    ) {
      image.src = "/assets/mascot.png";
      image.alt = "Illustration Chhiwa — photo indisponible";
    }
  },
  true,
);
window.addEventListener("hashchange", () => {
  state.chatOpen = false;
  document.querySelector("#chat-overlay")?.remove();
  window.scrollTo(0, 0);
  render().then(() =>
    document.querySelector("#main")?.focus({ preventScroll: true }),
  );
});
await initialize();
await render();
