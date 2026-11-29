import type { MetadataRoute } from "next";

/** Lets her add Bol Didi to the phone's home screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bol Didi",
    short_name: "Bol Didi",
    description: "A voice register for ASHA health workers, in ten Indian languages",
    lang: "en",
    start_url: "/",
    display: "standalone",
    background_color: "#eef0f5",
    theme_color: "#1f2766",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
