"use client";

import React, { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "mpr_pwa_install_dismissed_v1";

/**
 * Registers the PWA service worker in production builds and renders a zero-CLS
 * install banner only when Chromium fires `beforeinstallprompt`.
 */
export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const registerSw = () => {
        setTimeout(() => {
          navigator.serviceWorker
            .register("/sw.js", { scope: "/", updateViaCache: "none" })
            .then((reg) => reg.update().catch(() => {}))
            .catch(() => {});
        }, 2500);
      };

      if (document.readyState === "complete") {
        registerSw();
      } else {
        window.addEventListener("load", registerSw, { once: true });
      }
    }

    const onBeforeInstall = (event: Event) => {
      try {
        if (window.localStorage.getItem(DISMISS_KEY)) return;
      } catch {}
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (!deferredPrompt) return null;

  const handleInstall = async () => {
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "dismissed") {
        try {
          window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {}
      }
      setDeferredPrompt(null);
    } catch {
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setDeferredPrompt(null);
  };

  return (
    <aside
      aria-label="Install app"
      className="fixed bottom-3 left-3 sm:left-4 z-40 flex items-center gap-2 rounded-xl border border-slate-300 bg-white/95 backdrop-blur-md px-3 py-2 shadow-lg text-xs text-slate-800"
    >
      <button
        type="button"
        onClick={handleInstall}
        disabled={installing}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-2.5 py-1.5 font-bold text-white transition"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{installing ? "Installing..." : "Install App"}</span>
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </aside>
  );
}
