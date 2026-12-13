"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/pwa";

/**
 * On every page, from the very first visit (the language choice, the PIN
 * screen): the offline copy is set up and Chrome's install offer is kept.
 */
export function Pwa() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  return null;
}
