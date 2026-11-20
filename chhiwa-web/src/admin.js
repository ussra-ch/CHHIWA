import { csvText } from "./admin-utils.js";
import { api, demo } from "./api.js";
import {
  escape as e,
  money,
  safeImage,
  statusName,
  nextStatus,
} from "./core.js";
import * as fixture from "./demo.js";
import mealImages from "./meal-images.json";

const statuses = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];
const channel = (type) =>
  ({ PICKUP: "À emporter", DINE_IN: "Sur place", DELIVERY: "Livraison" })[
    type
  ] || type;
const payName = (value) =>
  ({ PAID: "Payée", UNPAID: "À encaisser", REFUNDED: "Remboursée" })[value] ||
  value;
const link = (path, label, cls = "") =>
  `<a class="${cls}" href="#/admin${path ? "/" + path : ""}">${label}</a>`;
const button = (label, action, extra = "", cls = "secondary small") =>
  `<button type="button" class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const date = (value, compact = false) =>
  new Intl.DateTimeFormat("fr-MA", {
    timeZone: "Africa/Casablanca",
    day: "2-digit",
    month: "short",
    ...(compact ? {} : { hour: "2-digit", minute: "2-digit" }),
  }).format(new Date(value));
const badge = (status) =>
  `<span class="admin-badge status-${e(status.toLowerCase())}"><i></i>${e(statusName(status))}</span>`;
const paymentBadge = (status) =>
  `<span class="admin-pay ${status === "PAID" ? "paid" : ""}">${e(payName(status))}</span>`;
const photo = (item) =>
  safeImage(item.imageUrl || mealImages[item.slug] || "/assets/mascot.png");
export function adminState(state) {
  return (state.admin ||= {
    days: 7,
    orders: {
      status: "",
      search: "",
      paymentStatus: "",
      type: "",
      offset: 0,
      from: "",
      to: "",
    },
    menu: { search: "", offset: 0 },
  });
}
const sectionHeader = (eyebrow, title, text, actions = "") =>
  `<div class="admin-heading"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="muted">${text}</p></div><div class="actions">${actions}</div></div>`;
const panel = (title, meta, body, cls = "") =>
  `<section class="admin-panel ${cls}"><div class="admin-panel-head"><h2>${title}</h2>${meta || ""}</div>${body}</section>`;
const empty = (text) =>
  `<div class="admin-empty"><span>✦</span><p>${text}</p></div>`;

export function adminLayout(content, section, state) {
  const name = state.user?.name?.split(" ")[0] || "la maison";
  const nav = [
    ["", "◈", "Vue d’ensemble"],
    ["orders", "☷", "Commandes"],
    ["menu", "◉", "La carte"],
    ["categories", "▦", "Catégories"],
    ["ingredients", "❋", "Ingrédients"],
    ["faqs", "?", "FAQ & réponses"],
    ["knowledge", "✦", "Assistant Chhiwa"],
    ["users", "♙", "Équipe & accès"],
    ["settings", "⚙", "Restaurant"],
  ].filter(([key]) => key !== "users" || demo || state.user?.role === "ADMIN");
  return `<div class="admin-workspace"><aside class="admin-sidebar" aria-label="Administration"><a class="admin-brand" href="#/admin">chhiwa.<span>LE COMPTOIR</span></a><small class="admin-nav-label">VOTRE RESTAURANT</small><nav aria-label="Sections administration">${nav.map(([key, icon, label]) => link(key, `<span aria-hidden="true">${icon}</span>${label}`, section === key ? "active" : "")).join("")}</nav><div class="admin-sidebar-note"><img src="/assets/mascot.png" alt=""><strong>Ça mijote bien.</strong><p>Les bons détails font les grands services.</p></div>${!demo ? button("Déconnexion", "logout", "", "secondary small admin-signout") : ""}<a class="admin-back" href="#/">↗ Retour au restaurant</a></aside><div class="admin-body"><div class="admin-topline"><span><i class="admin-live-dot"></i>${demo ? "APERÇU FICTIF · LECTURE SEULE" : "ESPACE PRIVÉ · ÉQUIPE CHHIWA"}</span><span>${e(name)} <b class="admin-avatar">${e(name.charAt(0).toUpperCase())}</b></span></div>${demo ? '<p class="admin-demo-note">Démonstration : commandes et statistiques fictives. Aucune modification réelle n’est envoyée.</p>' : ""}<div class="admin-content">${content}</div><div class="admin-footnote">Fait avec soin, servi avec amour. <span>✦ CHHIWA · LE COMPTOIR</span></div></div></div>`;
}
function variation(value, previous) {
  if (!previous)
    return '<span class="admin-trend neutral">Pas de référence précédente</span>';
  const change = ((value - previous) / previous) * 100;
  return `<span class="admin-trend ${change >= 0 ? "up" : "down"}">${change >= 0 ? "↗ +" : "↘ "}${change.toFixed(1).replace(".", ",")} % <small>vs période précédente</small></span>`;
}
function orderTable(items) {
  if (!items.length)
    return empty(
      "Aucune commande dans cette sélection. Le prochain service commence ici.",
    );
  return `<div class="table-scroll"><table class="admin-table"><thead><tr><th>Commande</th><th>Client & service</th><th>État</th><th>Paiement</th><th>Total</th><th><span class="skip">Détails</span></th></tr></thead><tbody>${items.map((o) => `<tr><td>${link(`orders/${encodeURIComponent(o.id)}`, `#${e(o.orderNumber)}`, "admin-order-number")}<small>${date(o.createdAt)}</small></td><td><strong>${e(o.customerName)}</strong><small>${channel(o.type)} · ${o.items?.reduce((n, i) => n + i.quantity, 0) || 0} article(s)</small></td><td>${badge(o.status)}</td><td>${paymentBadge(o.paymentStatus)}</td><td class="admin-money">${money(o.total)}</td><td>${link(`orders/${encodeURIComponent(o.id)}`, "Voir ↗", "text-link")}</td></tr>`).join("")}</tbody></table></div>`;
}
export async function adminDashboard(state) {
  const a = adminState(state),
    d = demo
      ? demoReport(a.days)
      : await api(`/staff/dashboard?days=${a.days}`);
  a.report = d;
  const periods = [
    [1, "Aujourd’hui"],
    [7, "7 jours"],
    [30, "30 jours"],
    [90, "90 jours"],
  ];
  const max = Math.max(1, ...d.series.map((p) => Number(p.paidTotal)));
  const alerts = [
    [
      d.queue.items.filter((o) => o.status === "PENDING").length,
      "commandes à confirmer dans la file affichée",
      "orders",
      "Traiter les commandes",
    ],
    [
      d.menu.missingIngredients,
      "fiches visibles sans ingrédients renseignés",
      "menu",
      "Vérifier les fiches",
    ],
    [
      d.menu.missingPhotos,
      "plats visibles attendent leur photo",
      "menu",
      "Compléter la carte",
    ],
    [
      d.menu.draftFaqs,
      "réponses FAQ en brouillon",
      "faqs",
      "Relire les réponses",
    ],
  ].filter(([count]) => count > 0);
  const totalChannel = Math.max(
    1,
    d.channels.reduce((n, c) => n + c.count, 0),
  );
  const chart = `<figure class="admin-chart"><figcaption>Montant des commandes payées <span>MAD</span></figcaption><div class="admin-chart-scale"><span>${money(max)}</span><span>0</span></div><div class="admin-bars">${d.series.map((p, i) => `<button type="button" class="admin-bar ${i === d.series.length - 1 ? "latest" : ""}" style="--bar-height:${Math.max(1, (Number(p.paidTotal) / max) * 100)}%" data-action="admin-day" data-day="${e(p.day)}" title="${e(p.day)} · ${money(p.paidTotal)} · ${p.orders} commandes" aria-label="Voir les commandes du ${e(p.day)}, ${money(p.paidTotal)}"><span></span></button>`).join("")}</div><div class="admin-chart-axis"><span>${date(d.series[0].day + "T12:00:00Z", true)}</span><span>${date(d.series.at(-1).day + "T12:00:00Z", true)}</span></div></figure>`;
  const top = d.topDishes.length
    ? `<ol class="admin-top-dishes">${d.topDishes.map((m, i) => `<li><span class="admin-rank">0${i + 1}</span><img src="${e(photo(m))}" alt=""><div><strong>${e(m.name)}</strong><small>${m.quantity} portions · ${money(m.revenue)}</small></div>${m.id ? link(`menu/${encodeURIComponent(m.id)}`, "↗", "admin-dish-open") : ""}</li>`).join("")}</ol>`
    : empty(
        "Vos meilleures ventes apparaîtront après les premières commandes payées.",
      );
  return `${sectionHeader("LE GOÛT DES BONNES DÉCISIONS", 'Bonjour, la maison <span class="admin-spark">✦</span>', "Vos chiffres, votre cuisine, votre rythme.", button("↻ Actualiser", "refresh") + button("↓ Exporter les chiffres", "admin-export-report"))}<div class="admin-period-row"><div class="admin-periods" role="group" aria-label="Période des statistiques">${periods.map(([days, label]) => button(label, "admin-period", `data-days="${days}" aria-pressed="${a.days === days}"`, a.days === days ? "small" : "secondary small")).join("")}</div><span>${date(d.period.from, true)} — ${date(d.generatedAt, true)} · Casablanca</span></div><div class="admin-kpis"><article class="admin-kpi featured"><div><span>Ventes payées</span><span class="admin-kpi-icon">↗</span></div><strong>${money(d.summary.paidTotal)}</strong>${variation(Number(d.summary.paidTotal), Number(d.previous.paidTotal))}</article><article class="admin-kpi"><div><span>Commandes</span><span class="admin-kpi-icon">☷</span></div><strong>${d.summary.orders}<small> commandes</small></strong>${variation(d.summary.orders, d.previous.orders)}</article><article class="admin-kpi"><div><span>Panier moyen payé</span><span class="admin-kpi-icon">◡</span></div><strong>${money(d.summary.averageBasket)}</strong><span class="admin-trend neutral">${d.summary.paidOrders} commande(s) payée(s)</span></article><article class="admin-kpi"><div><span>En attente de paiement</span><span class="admin-kpi-icon">◷</span></div><strong>${money(d.summary.outstanding)}</strong><span class="admin-trend neutral">Hors commandes annulées</span></article></div><div class="admin-chart-grid">${panel("Une cuisine qui fait des heureux.", '<span class="admin-dot-legend">● Ventes payées</span>', chart)}${panel("Les chouchous de la carte", '<span class="admin-mini-tag">TOP 5</span>', top)}</div><div class="admin-service-banner"><div><p class="eyebrow">LE SERVICE N’ATTEND PAS</p><h2>${d.queue.total ? `${d.queue.total} commande(s) en cours.` : "Prêts pour les prochaines envies."}</h2><p>Une attention, un plat, un client heureux.</p>${link("orders", "Ouvrir le carnet de commandes ↗", "btn small")}</div><img src="/assets/mascot.png" alt="Le petit tajine veille au service"></div>${panel("Le service en cours", link("orders", "Tout voir ↗", "text-link"), `<p class="admin-panel-note">Les 8 plus anciennes commandes actives · toutes dates confondues.</p>${orderTable(d.queue.items)}`)}<div class="admin-bottom-grid">${panel("Les détails qui comptent", `<span class="admin-count">${alerts.length}</span>`, alerts.length ? `<ul class="admin-alerts">${alerts.map(([count, text, path, cta]) => `<li><b>${count}</b><div><p>${e(text)}</p>${link(path, cta + " ↗", "text-link")}</div></li>`).join("")}</ul>` : empty("Aucune alerte de complétude sur les fiches visibles."))}${panel("À chaque envie, son service", "", `<div class="admin-channels">${d.channels.map((c, i) => `<div><span>${channel(c.type)}<b>${c.count}</b></span><div class="admin-progress"><i style="width:${(c.count / totalChannel) * 100}%;--channel-color:${["#c73527", "#e99c8e", "#ffd65b"][i]}"></i></div></div>`).join("")}</div><div class="admin-customer-summary"><strong>${d.customers.ordering}</strong><span>clients distincts par téléphone<br>${d.customers.newAccounts} nouveaux comptes clients</span></div>`)}${panel("Chhiwa, côté conversation", '<span class="admin-mini-tag">✦ ASSISTANT</span>', `<div class="admin-assistant-metrics"><div><strong>${d.assistant.conversations}</strong><span>conversations</span></div><div><strong>${d.assistant.messages}</strong><span>messages clients</span></div></div><p class="muted">${d.assistant.handoffs} réponse(s) orientant vers l’équipe. Ce nombre inclut les précautions allergènes, pas seulement les questions sans réponse.</p>${link("knowledge", "Soigner ses réponses ↗", "text-link")}`)}</div><p class="admin-data-note">Dernière actualisation : ${date(d.generatedAt)} · Africa/Casablanca. Ventes : commandes créées sur la période et payées à ce jour, hors annulations. La journée courante est partielle. Comparaison avec les ${d.days} jours précédents. Les dates d’encaissement, coûts, marges, stocks et visites web ne sont pas suivis.</p>`;
}

export async function adminOrders(state) {
  const a = adminState(state),
    f = a.orders;
  const params = new URLSearchParams({ limit: "25", offset: String(f.offset) });
  for (const key of ["status", "paymentStatus", "type", "search", "from", "to"])
    if (f[key]) params.set(key, f[key]);
  const result = demo ? demoOrders(f) : await api("/staff/orders?" + params);
  a.orderResult = result;
  const options = (values, current) =>
    values
      .map(
        ([v, label]) =>
          `<option value="${e(v)}" ${v === current ? "selected" : ""}>${e(label)}</option>`,
      )
      .join("");
  return `${sectionHeader("LE CARNET DE SERVICE", "Chaque commande compte.", "Du premier bonjour à la dernière bouchée.", button("↻ Actualiser", "refresh") + button("↓ Exporter cette page", "admin-export-orders"))}<div class="admin-status-tabs" role="group" aria-label="État des commandes">${[["", "Toutes"], ...statuses.map((s) => [s, statusName(s)])].map(([s, label]) => button(label, "admin-status-filter", `data-status="${s}" aria-pressed="${f.status === s}"`, f.status === s ? "small" : "secondary small")).join("")}</div><form data-form="admin-orders-filter" class="admin-filter"><div class="form-error error" role="alert"></div><label class="field">Client, téléphone ou numéro<input type="search" name="search" value="${e(f.search)}" placeholder="Chercher une commande…" maxlength="100"></label><label class="field">Paiement<select name="paymentStatus">${options(
    [
      ["", "Tous"],
      ["UNPAID", "À encaisser"],
      ["PAID", "Payées"],
      ["REFUNDED", "Remboursées"],
    ],
    f.paymentStatus,
  )}</select></label><label class="field">Service<select name="type">${options([["", "Tous"], ...["PICKUP", "DINE_IN", "DELIVERY"].map((t) => [t, channel(t)])], f.type)}</select></label><button type="submit" class="btn small">Filtrer</button>${button("Réinitialiser", "admin-reset-orders")}</form>${f.from ? `<p class="note">Journée filtrée : ${date(f.from, true)} · Casablanca ${button("Retirer la date", "admin-clear-date")}</p>` : ""}${panel("Les commandes de la maison", `<span class="admin-count">${result.total}</span>`, orderTable(result.items))}<div class="admin-pagination"><span>${result.total ? f.offset + 1 : 0}–${Math.min(f.offset + 25, result.total)} sur ${result.total} commandes</span><div>${button("← Précédent", "admin-orders-page", `data-offset="${Math.max(0, f.offset - 25)}" ${f.offset === 0 ? "disabled" : ""}`)}${button("Suivant →", "admin-orders-page", `data-offset="${f.offset + 25}" ${f.offset + 25 >= result.total ? "disabled" : ""}`)}</div></div>`;
}

export async function adminOrder(id) {
  const o = demo
    ? sampleOrders().find((o) => o.id === id)
    : await api("/staff/orders/" + encodeURIComponent(id));
  if (!o) return empty("Commande introuvable.");
  const disabled = demo ? "disabled" : "";
  return `<div class="admin-order-detail">${link("orders", "← Toutes les commandes", "text-link")}${sectionHeader(`COMMANDE #${e(o.orderNumber)}`, e(statusName(o.status)), `${date(o.createdAt)} · ${channel(o.type)}`, button("Imprimer le bon", "admin-print"))}<div class="admin-detail-grid">${panel("Le bon de cuisine", badge(o.status), `<div class="admin-order-lines">${o.items.map((i) => `<div><span class="admin-quantity">${i.quantity}×</span><div><strong>${e(i.itemName)}</strong>${i.notes ? `<p class="admin-kitchen-note">${e(i.notes)}</p>` : ""}</div><strong>${money(i.lineTotal)}</strong></div>`).join("")}</div>${o.notes ? `<div class="admin-note-box"><strong>Note du client</strong><p>${e(o.notes)}</p></div>` : '<p class="muted">Aucune note supplémentaire.</p>'}<div class="admin-order-totals"><p>Sous-total <b>${money(o.subtotal)}</b></p><p>Livraison <b>${money(o.deliveryFee)}</b></p><p>Remise <b>− ${money(o.discount)}</b></p><p class="grand">Total <b>${money(o.total)}</b></p></div>`)}<div class="stack">${panel("À qui fait-on plaisir ?", "", `<h3>${e(o.customerName)}</h3><a class="text-link" href="tel:${e(o.customerPhone.replace(/[^+\d]/g, ""))}">${e(o.customerPhone)}</a><p>${channel(o.type)}</p>${o.deliveryAddress ? `<div class="admin-note-box">${e(o.deliveryAddress.street)}<br>${e(o.deliveryAddress.city)}<p>${e(o.deliveryAddress.details || "")}</p></div>` : ""}`)}${panel("Le paiement", paymentBadge(o.paymentStatus), `<p>${e(payName(o.paymentStatus))} <small>(${e(o.paymentStatus)})</small> · espèces</p><p class="muted">Confirmez uniquement les espèces réellement reçues.</p>${o.paymentStatus === "UNPAID" && ["CONFIRMED", "PREPARING", "READY"].includes(o.status) ? button("Confirmer les espèces reçues", "cash", `data-id="${e(o.id)}" ${disabled}`) : ""}`)}</div></div>${panel("Faire avancer le service", "", `<div class="actions">${nextStatus(o.status) ? button("Marquer " + statusName(nextStatus(o.status)), "staff-status", `data-id="${e(o.id)}" data-current="${o.status}" data-next="${nextStatus(o.status)}" ${disabled}`, "small") : ""}${["PENDING", "CONFIRMED"].includes(o.status) && o.paymentStatus === "UNPAID" ? button("Annuler la commande", "staff-status", `data-id="${e(o.id)}" data-current="${o.status}" data-next="CANCELLED" ${disabled}`) : ""}</div><p class="muted">Créée le ${date(o.createdAt)} · dernière mise à jour ${date(o.updatedAt)}. Le serveur vérifie chaque transition. Une commande doit être payée avant d’être terminée.</p>`)}</div>`;
}
export async function adminMenu(state) {
  const a = adminState(state),
    f = a.menu;
  const result = demo
    ? {
        items: fixture.items.filter(
          (m) =>
            !f.search || m.name.toLowerCase().includes(f.search.toLowerCase()),
        ),
        total: fixture.items.filter(
          (m) =>
            !f.search || m.name.toLowerCase().includes(f.search.toLowerCase()),
        ).length,
      }
    : await api(
        `/staff/menu/items?limit=24&offset=${f.offset}&search=${encodeURIComponent(f.search)}`,
      );
  return `${sectionHeader("DANS LES COULISSES DU GOÛT", "Une carte qui donne envie.", "Photos, ingrédients et disponibilités : tout commence ici.", demo ? "" : link("menu/new", "+ Nouveau plat", "btn small"))}<form data-form="admin-menu-filter" class="admin-filter"><label class="field">Chercher dans la carte<input name="search" type="search" value="${e(f.search)}" maxlength="100" placeholder="Tajine, dessert, boisson…"></label><button class="btn small" type="submit">Rechercher</button><span>${result.total} fiches au total</span></form><div class="admin-menu-grid">${result.items.map((m) => `<article class="admin-menu-card"><div class="admin-menu-photo"><img src="${e(photo(m))}" alt="${e(m.name)}"><span class="admin-menu-availability ${m.isAvailable ? "" : "hidden-item"}">${m.isAvailable ? "● Disponible" : "○ Masqué"}</span></div><div><small>${e(m.category?.name || "La carte")}</small><h2>${e(m.name)}</h2><strong class="price">${money(m.price)}</strong><p class="muted">${m.ingredients?.length || 0} ingrédients · ${m.dietaryTags?.includes("VEGAN") ? "Vegan" : m.dietaryTags?.includes("VEGETARIAN") ? "Végétarien" : "Recette maison"}</p><div class="actions">${demo ? '<span class="muted">Aperçu en lecture seule</span>' : link(`menu/${e(m.id)}`, "Modifier ↗", "text-link") + button(m.isAvailable ? "Masquer" : "Afficher", "availability", `data-id="${e(m.id)}" data-value="${!m.isAvailable}"`)}</div></div></article>`).join("")}</div>${!result.items.length ? empty("Aucune fiche pour cette recherche.") : ""}${!demo ? `<div class="admin-pagination"><span>${result.total ? f.offset + 1 : 0}–${Math.min(f.offset + 24, result.total)} sur ${result.total}</span><div>${button("← Précédent", "admin-menu-page", `data-offset="${Math.max(0, f.offset - 24)}" ${!f.offset ? "disabled" : ""}`)}${button("Suivant →", "admin-menu-page", `data-offset="${f.offset + 24}" ${f.offset + 24 >= result.total ? "disabled" : ""}`)}</div></div>` : ""}`;
}
export function adminSettings(state) {
  const s = state.store;
  return `${sectionHeader("LES DÉTAILS DE LA MAISON", "Un restaurant, bien réglé.", "Les services réellement activés dans votre application.")}<div class="admin-detail-grid">${panel("Le service & les paiements", "", `<dl class="admin-setting-list"><div><dt>Devise</dt><dd>${e(s?.currency || "MAD")}</dd></div><div><dt>Services</dt><dd>${s?.orderTypes.map(channel).join(" · ") || "Non chargé"}</dd></div><div><dt>Paiement</dt><dd>Espèces · confirmation par l’équipe</dd></div><div><dt>Fuseau du reporting</dt><dd>Africa/Casablanca</dd></div></dl>`)}${panel("La livraison", "", `<dl class="admin-setting-list"><div><dt>État</dt><dd>${s?.delivery?.enabled ? "Activée" : "Désactivée"}</dd></div><div><dt>Villes desservies</dt><dd>${e(s?.delivery?.cities?.join(", ") || "Aucune")}</dd></div><div><dt>Frais configurés</dt><dd>${money(s?.delivery?.fee || 0)}</dd></div></dl>`)}</div>${panel("La bonne information, au bon endroit", "", `<div class="admin-quick-links">${link("faqs", "<strong>Horaires & coordonnées ↗</strong><span>Modifier les réponses publiées qui renseignent vos clients.</span>")}${link("ingredients", "<strong>Allergènes & ingrédients ↗</strong><span>Relire les fiches avec l’équipe cuisine.</span>")}${link("users", "<strong>Équipe & accès ↗</strong><span>Accès administrateur requis pour gérer les rôles.</span>")}</div><p class="admin-data-note">Les frais, les villes et les services sont configurés dans l’environnement serveur. Cette page ne prétend pas enregistrer de réglages non pris en charge. Les horaires sont publiés dans les FAQ. Stocks, coûts, réservations et avis clients ne sont pas encore collectés.</p>`)}`;
}

function download(rows, filename) {
  const url = URL.createObjectURL(
    new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// A civil day picked from a report already has exact range boundaries supplied by the API.
function civilBoundary(day) {
  let time = Date.parse(day + "T00:00:00Z");
  const desired = time;
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  for (let n = 0; n < 3; n++)
    time +=
      desired -
      Date.parse(formatter.format(new Date(time)).replace(" ", "T") + "Z");
  return time;
}
export async function adminClick(action, target, state, render, go) {
  if (!action.startsWith("admin-")) return false;
  const a = adminState(state);
  if (action === "admin-period") a.days = Number(target.dataset.days);
  if (action === "admin-status-filter")
    Object.assign(a.orders, { status: target.dataset.status, offset: 0 });
  if (action === "admin-orders-page")
    a.orders.offset = Number(target.dataset.offset);
  if (action === "admin-menu-page")
    a.menu.offset = Number(target.dataset.offset);
  if (action === "admin-reset-orders")
    Object.assign(a.orders, {
      status: "",
      search: "",
      type: "",
      paymentStatus: "",
      from: "",
      to: "",
      offset: 0,
    });
  if (action === "admin-clear-date")
    Object.assign(a.orders, { from: "", to: "", offset: 0 });
  if (action === "admin-day") {
    const start = civilBoundary(target.dataset.day),
      next = new Date(Date.parse(target.dataset.day + "T12:00:00Z") + 86400000)
        .toISOString()
        .slice(0, 10);
    Object.assign(a.orders, {
      from: new Date(start).toISOString(),
      to: new Date(civilBoundary(next) - 1).toISOString(),
      status: "",
      offset: 0,
    });
    go("/admin/orders");
    return true;
  }
  if (action === "admin-print") {
    window.print();
    return true;
  }
  if (action === "admin-export-report") {
    download(
      [
        ["Date Casablanca", "Commandes", "Montant commandes payées MAD"],
        ...a.report.series.map((p) => [p.day, p.orders, p.paidTotal]),
      ],
      "chhiwa-statistiques.csv",
    );
    return true;
  }
  if (action === "admin-export-orders") {
    download(
      [
        [
          "Commande",
          "Créée Casablanca",
          "Client",
          "État",
          "Paiement",
          "Service",
          "Total MAD",
        ],
        ...(a.orderResult?.items || []).map((o) => [
          o.orderNumber,
          date(o.createdAt),
          o.customerName,
          statusName(o.status),
          payName(o.paymentStatus),
          channel(o.type),
          o.total,
        ]),
      ],
      "chhiwa-commandes-page.csv",
    );
    return true;
  }
  await render();
  return true;
}
export async function adminSubmit(action, data, state, render) {
  const a = adminState(state);
  if (action === "admin-orders-filter") {
    for (const k of ["search", "paymentStatus", "type"])
      a.orders[k] = String(data.get(k) || "").trim();
    a.orders.offset = 0;
    await render();
    return true;
  }
  if (action === "admin-menu-filter") {
    a.menu.search = String(data.get("search") || "").trim();
    a.menu.offset = 0;
    await render();
    return true;
  }
  return false;
}

function sampleOrders() {
  const now = new Date();
  return Array.from({ length: 42 }, (_, i) => {
    const meal = fixture.items[i % fixture.items.length],
      quantity = i % 5 === 0 ? 2 : 1;
    const createdAt = new Date(now.getTime() - i * 3.7 * 3600000).toISOString();
    const status =
      i < 6 ? statuses[i % 4] : i % 11 === 0 ? "CANCELLED" : "COMPLETED";
    const total = (Number(meal.price) * quantity).toFixed(2);
    return {
      id: `preview-${i + 1}`,
      orderNumber: String(1042 - i),
      customerName: [
        "Salma · démo",
        "Yassine · démo",
        "Amine · démo",
        "Nour · démo",
      ][i % 4],
      customerPhone: "+212600000000",
      type: ["PICKUP", "DINE_IN", "DELIVERY"][i % 3],
      status,
      paymentStatus: status === "COMPLETED" || i === 2 ? "PAID" : "UNPAID",
      total,
      subtotal: total,
      deliveryFee: "0.00",
      discount: "0.00",
      createdAt,
      updatedAt: createdAt,
      items: [
        {
          itemName: meal.name,
          quantity,
          unitPrice: meal.price,
          lineTotal: total,
          menuItemId: meal.id,
          notes: i % 5 === 0 ? "Données fictives · sauce à part" : null,
        },
      ],
    };
  });
}
function demoOrders(filters) {
  const list = sampleOrders().filter(
    (o) =>
      (!filters.status || o.status === filters.status) &&
      (!filters.paymentStatus || o.paymentStatus === filters.paymentStatus) &&
      (!filters.type || o.type === filters.type) &&
      (!filters.from || o.createdAt >= filters.from) &&
      (!filters.to || o.createdAt <= filters.to) &&
      (!filters.search ||
        (o.customerName + o.customerPhone + o.orderNumber)
          .toLowerCase()
          .includes(filters.search.toLowerCase().replace("#", ""))),
  );
  return {
    items: list.slice(filters.offset, filters.offset + 25),
    total: list.length,
  };
}
function demoReport(days) {
  const all = sampleOrders(),
    today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Casablanca",
    }).format(new Date());
  const first = new Date(
    Date.parse(today + "T12:00:00Z") - (days - 1) * 86400000,
  )
    .toISOString()
    .slice(0, 10);
  const orders = all.filter(
    (o) => o.createdAt >= new Date(civilBoundary(first)).toISOString(),
  );
  const paid = orders.filter(
    (o) => o.paymentStatus === "PAID" && o.status !== "CANCELLED",
  );
  const paidTotal = paid.reduce((n, o) => n + Number(o.total), 0);
  const top = new Map();
  for (const o of paid)
    for (const i of o.items) {
      const old = top.get(i.menuItemId) || {
        id: i.menuItemId,
        name: i.itemName,
        quantity: 0,
        revenue: 0,
        ...fixture.items.find((m) => m.id === i.menuItemId),
      };
      old.quantity += i.quantity;
      old.revenue = Number(old.revenue) + Number(i.lineTotal);
      top.set(i.menuItemId, old);
    }
  const counts = (status) => orders.filter((o) => o.status === status).length;
  return {
    days,
    generatedAt: new Date().toISOString(),
    period: { from: new Date(civilBoundary(first)).toISOString() },
    summary: {
      paidTotal: paidTotal.toFixed(2),
      orders: orders.length,
      averageBasket: paid.length
        ? (paidTotal / paid.length).toFixed(2)
        : "0.00",
      paidOrders: paid.length,
      outstanding: orders
        .filter((o) => o.paymentStatus === "UNPAID" && o.status !== "CANCELLED")
        .reduce((n, o) => n + Number(o.total), 0)
        .toFixed(2),
    },
    previous: { paidTotal: 0, orders: 0 },
    series: Array.from({ length: days }, (_, i) => {
      const day = new Date(Date.parse(first + "T12:00:00Z") + i * 86400000)
        .toISOString()
        .slice(0, 10);
      const dayOrders = orders.filter(
        (o) =>
          new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Casablanca",
          }).format(new Date(o.createdAt)) === day,
      );
      return {
        day,
        orders: dayOrders.length,
        paidTotal: dayOrders
          .filter((o) => o.paymentStatus === "PAID" && o.status !== "CANCELLED")
          .reduce((n, o) => n + Number(o.total), 0)
          .toFixed(2),
      };
    }),
    topDishes: [...top.values()]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)
      .map((m) => ({ ...m, revenue: Number(m.revenue).toFixed(2) })),
    statuses: statuses.map((status) => ({ status, _count: counts(status) })),
    channels: ["PICKUP", "DINE_IN", "DELIVERY"].map((type) => ({
      type,
      count: orders.filter((o) => o.type === type).length,
    })),
    menu: {
      total: fixture.items.length,
      visible: fixture.items.length,
      unavailable: 0,
      missingPhotos: 0,
      missingIngredients: 0,
      categories: 6,
      ingredients: 33,
      allergens: 6,
      draftFaqs: 0,
      publishedFaqs: fixture.faqs.length,
    },
    assistant: {
      conversations: 18,
      messages: 64,
      handoffs: 5,
      providerConfigured: false,
    },
    customers: { ordering: 4, newAccounts: 0 },
    queue: {
      total: all.filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status))
        .length,
      items: all
        .filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(0, 8),
    },
  };
}
export async function adminDemoSection(section, state) {
  if (!section) return adminDashboard(state);
  if (section === "settings") return adminSettings(state);
  if (section === "menu") return adminMenu(state);
  if (section === "orders") return adminOrders(state);
  if (section === "knowledge")
    return (
      sectionHeader(
        "LE SAVOIR DE CHHIWA",
        "Un assistant bien nourri.",
        "La bonne réponse commence par une bonne information.",
      ) +
      panel(
        "Sa bibliothèque",
        "",
        `<div class="admin-quick-links">${link("menu", `<strong>${fixture.items.length} fiches de plats ↗</strong><span>Prix et ingrédients de la carte.</span>`)}${link("faqs", `<strong>${fixture.faqs.length} FAQ de démonstration ↗</strong><span>Horaires et réponses du restaurant.</span>`)}</div><p class="note">Darija & mémoire des allergies. L’aperçu reste local ; l’IA nécessite une configuration serveur. Synchronisation et modification disponibles en mode connecté.</p>`,
      )
    );
  const records =
    section === "categories"
      ? fixture.categories.map((c) => [c.name, c.description])
      : section === "ingredients"
        ? [
            ...new Map(
              fixture.items.flatMap((m) =>
                m.ingredients.map((i) => [
                  i.ingredient.name,
                  [
                    i.ingredient.name,
                    i.ingredient.isAllergen
                      ? "Allergène déclaré"
                      : "Ingrédient de recette",
                  ],
                ]),
              ),
            ).values(),
          ]
        : section === "faqs"
          ? fixture.faqs.map((f) => [f.question, f.answer])
          : [
              [
                "Administrateur · démonstration",
                "Gestion des accès réservée au compte ADMIN.",
              ],
              [
                "Équipe cuisine · démonstration",
                "Accès aux commandes et à la carte, sans gestion des rôles.",
              ],
            ];
  return (
    sectionHeader(
      "LES COULISSES",
      {
        categories: "Les familles de saveurs.",
        ingredients: "Chaque ingrédient compte.",
        faqs: "Les bonnes réponses.",
        users: "Une équipe bien organisée.",
      }[section] || "Le restaurant",
      "Aperçu en lecture seule. Connectez-vous avec un compte autorisé pour gérer ces informations.",
    ) +
    panel(
      "Les informations de la maison",
      "",
      `<div class="admin-records">${records.map(([name, detail]) => `<details><summary>${e(name)}</summary><p>${e(detail || "")}</p></details>`).join("")}</div>`,
    )
  );
}
