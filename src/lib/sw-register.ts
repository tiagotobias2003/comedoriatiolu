// Único ponto de registro do service worker (modo offline). Nunca registra em dev, preview ou dentro do editor.
const SW_URL = "/sw.js";
const PREVIEW_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

function refused(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  const host = window.location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (PREVIEW_HOSTS.some((d) => host.endsWith(d)) && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
  if (/^project--[a-z0-9-]+-dev$/.test(label) && PREVIEW_HOSTS.some((d) => host.endsWith(d))) return true;
  if (host === "lovableproject.com" || host.endsWith(".lovableproject.com")) return true;
  if (host === "lovableproject-dev.com" || host.endsWith(".lovableproject-dev.com")) return true;
  if (host === "beta.lovable.dev" || host.endsWith(".beta.lovable.dev")) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

export async function registerOfflineWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (refused()) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter((r) => r.active?.scriptURL.endsWith(SW_URL)).map((r) => r.unregister()));
    return;
  }
  await navigator.serviceWorker.register(SW_URL, { scope: "/" });
}
