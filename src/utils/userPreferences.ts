import type { TranslationMode } from "../types/linguistics";

const TRANSLATION_MODE_STORAGE_KEY = "kieli-lehti-translation-mode";
const ONBOARDING_DISMISSED_KEY = "kieli-lehti-onboarding-dismissed";

function isTranslationMode(value: string | null): value is TranslationMode {
  return value === "all" || value === "en" || value === "ru" || value === "none";
}

/**
 * Resolves the initial article translation mode:
 * 1. Saved user preference in localStorage, if present.
 * 2. Browser language match ("ru" -> FI + RU), falling back to FI + EN.
 */
export function readInitialTranslationMode(): TranslationMode {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(TRANSLATION_MODE_STORAGE_KEY);
      if (isTranslationMode(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage access restrictions
    }
  }

  if (typeof navigator !== "undefined") {
    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (const lang of candidates) {
      if (!lang) continue;
      const prefix = lang.toLowerCase().split("-")[0];
      if (prefix === "ru") return "ru";
      if (prefix === "en") return "en";
    }
  }

  return "en";
}

export function saveTranslationMode(mode: TranslationMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TRANSLATION_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage access restrictions
  }
}

export function readOnboardingDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveOnboardingDismissed(dismissed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (dismissed) {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, "1");
    } else {
      window.localStorage.removeItem(ONBOARDING_DISMISSED_KEY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}
