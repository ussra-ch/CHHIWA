import { guestSecret } from "./core.js";
export const demo =
  import.meta.env.VITE_DEMO === "true" ||
  new URLSearchParams(location.search).get("demo") === "1";
let guest = sessionStorage.getItem("chhiwa.guest");
if (!guest || !/^[A-Za-z0-9_-]{43}$/.test(guest)) {
  guest = guestSecret();
  sessionStorage.setItem("chhiwa.guest", guest);
}
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
export async function api(path, options = {}) {
  const token = options.guest ? null : sessionStorage.getItem("chhiwa.token");
  const headers = {
    "Content-Type": "application/json",
    ...(token
      ? { Authorization: `Bearer ${token}` }
      : { "X-Guest-Token": guest }),
  };
  let response;
  try {
    response = await fetch(
      `${import.meta.env.VITE_API_BASE || "/api/v1"}${path}`,
      {
        method: options.method || "GET",
        headers,
        signal: AbortSignal.timeout(25000),
        ...(options.body !== undefined
          ? { body: JSON.stringify(options.body) }
          : {}),
      },
    );
  } catch {
    throw new ApiError(
      "Connexion interrompue. Vos modifications locales sont conservées. Réessayez.",
      0,
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) sessionStorage.removeItem("chhiwa.token");
    throw new ApiError(
      Array.isArray(data?.message)
        ? data.message.join(" · ")
        : data?.message || "Le service est indisponible.",
      response.status,
    );
  }
  return data;
}
