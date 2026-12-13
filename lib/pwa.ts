/*
  Putting Bol Didi on the home screen. Chrome offers it once (the
  "beforeinstallprompt" event), often before "My details" is ever opened, so
  the offer is kept here from the moment the page loads. iPhones make no
  offer: there she adds it from the Share menu herself.
*/

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Installed (opened from the icon), ready to offer, an iPhone (Share menu), or nothing to do. */
export type InstallState = "installed" | "ready" | "ios" | "none";

let offer: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer = e as InstallPrompt;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    installed = true;
    changed();
  });
}

function standalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function iPhone(): boolean {
  // iPads report themselves as a Mac; the touch screen gives them away.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function installState(): InstallState {
  if (typeof window === "undefined") return "none";
  if (installed || standalone()) return "installed";
  if (offer) return "ready";
  return iPhone() ? "ios" : "none";
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Show the phone's own "Install" sheet. True if she said yes. */
export async function install(): Promise<boolean> {
  const o = offer;
  if (!o) return false;
  // The offer can be used once.
  offer = null;
  await o.prompt();
  const { outcome } = await o.userChoice;
  changed();
  return outcome === "accepted";
}

/**
 * Keep the app on the phone so it opens and works with no network. Production
 * builds only: in development the cached files would hide every change.
 */
export function registerServiceWorker(): void {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register("/sw.js")
    .then(async (reg) => {
      await navigator.serviceWorker.ready;
      // The files this first visit already loaded, so the next visit works offline too.
      const urls = [location.pathname, ...performance.getEntriesByType("resource").map((r) => r.name)].filter((u) => !u.includes("/api/"));
      (reg.active ?? navigator.serviceWorker.controller)?.postMessage({ type: "cache", urls });
    })
    .catch(() => {
      // No offline copy this time; the app still works online.
    });
}
