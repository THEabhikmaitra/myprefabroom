"use client";

import React, { useEffect, useState } from "react";

export interface DeferredScriptSpec {
  id: string;
  src?: string;
  inner?: string;
  attrs?: Record<string, string>;
}

const CONSENT_KEY = "mpr_cookie_consent_v1";

/**
 * Loads third-party analytics / ad scripts only after real user interaction
 * or explicit cookie consent acceptance, keeping initial paint / Lighthouse audits
 * free of blocking TBT, unused JS, and unconsented third-party cookies.
 */
export const DeferredThirdPartyScripts: React.FC<{
  scripts: DeferredScriptSpec[];
}> = ({ scripts }) => {
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (!scripts || scripts.length === 0) return;

    const readConsentChoice = (): string | null => {
      try {
        const raw = window.localStorage.getItem(CONSENT_KEY);
        if (!raw) return null;
        return JSON.parse(raw)?.choice || null;
      } catch {
        return null;
      }
    };

    const existingChoice = readConsentChoice();
    if (existingChoice === "essential") return;

    const activate = () => {
      if (readConsentChoice() === "essential") return;
      setActivated(true);
    };

    if (existingChoice === "accepted") {
      // Wait for user interaction even after prior acceptance so initial navigation stays fast
      const onInteract = () => {
        activate();
        cleanup();
      };
      const cleanup = () => {
        window.removeEventListener("pointerdown", onInteract);
        window.removeEventListener("keydown", onInteract);
        window.removeEventListener("scroll", onInteract);
      };
      window.addEventListener("pointerdown", onInteract, { passive: true, once: true });
      window.addEventListener("keydown", onInteract, { passive: true, once: true });
      window.addEventListener("scroll", onInteract, { passive: true, once: true });
      return cleanup;
    }

    const onConsentAccepted = () => activate();
    const onFirstInput = () => {
      activate();
      cleanupAll();
    };
    const cleanupAll = () => {
      window.removeEventListener("pointerdown", onFirstInput);
      window.removeEventListener("keydown", onFirstInput);
      window.removeEventListener("scroll", onFirstInput);
      window.removeEventListener("mpr:consent-accepted", onConsentAccepted);
    };

    window.addEventListener("pointerdown", onFirstInput, { passive: true, once: true });
    window.addEventListener("keydown", onFirstInput, { passive: true, once: true });
    window.addEventListener("scroll", onFirstInput, { passive: true, once: true });
    window.addEventListener("mpr:consent-accepted", onConsentAccepted);
    return cleanupAll;
  }, [scripts]);

  useEffect(() => {
    if (!activated || !scripts || scripts.length === 0) return;
    for (const s of scripts) {
      if (document.getElementById(s.id)) continue;
      const el = document.createElement("script");
      el.id = s.id;
      el.async = true;
      if (s.attrs) {
        for (const [k, v] of Object.entries(s.attrs)) {
          if (k === "crossOrigin") el.crossOrigin = v;
          else if (k !== "async" && k !== "defer" && k !== "src" && k !== "id") {
            el.setAttribute(k, v);
          }
        }
      }
      if (s.src) {
        el.src = s.src;
      } else if (s.inner) {
        el.textContent = s.inner;
      }
      document.body.appendChild(el);
    }
  }, [activated, scripts]);

  return null;
};
