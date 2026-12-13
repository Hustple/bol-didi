import type { MetadataRoute } from "next";

/**
 * Lets her put Bol Didi on the phone's home screen and open it like an app:
 * its own window, its own icon, and it opens with no network (public/sw.js).
 * Long-press the icon for the shortcuts; each opens a screen the way saying
 * it would ("due list", "type"): see the `go` handling in components/App.tsx.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Bol Didi",
    short_name: "Bol Didi",
    description: "A voice register for ASHA health workers, in ten Indian languages",
    lang: "en",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef0f5",
    theme_color: "#1f2766",
    categories: ["medical", "health", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "Due list", short_name: "Due list", url: "/?go=due", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Registers", short_name: "Registers", url: "/?go=registers", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Type a visit", short_name: "Type", url: "/?go=type", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    // The richer install sheet: what she will see, before she installs it.
    screenshots: [
      { src: "/screenshots/home.png", sizes: "360x740", type: "image/png", form_factor: "narrow", label: "Today's work, in her language" },
      { src: "/screenshots/saved.png", sizes: "360x740", type: "image/png", form_factor: "narrow", label: "A visit saved, with the referral alert" },
      { src: "/screenshots/demo-wide.png", sizes: "1280x750", type: "image/png", form_factor: "wide", label: "Bol Didi beside the live visit observer" },
    ],
  };
}
