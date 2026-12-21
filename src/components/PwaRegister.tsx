"use client";

import { useEffect } from "react";

// Registers the service worker in production and applies updates promptly:
// when a new service worker takes control, reload once so installed
// home-screen apps (especially on iOS, which can keep a stale shell for a
// long time) pick up the new version instead of running old code.
export function PwaRegister() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        // Check for a newer service worker on each launch.
        reg.update().catch(() => {});
      })
      .catch((err) => {
        console.warn("[PWA] ServiceWorker registration failed:", err);
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
    };
  }, []);

  return null;
}
