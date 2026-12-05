import type { SupportedLocale } from "../i18n/types";

const LOCALE_STORAGE_KEY = "kieli-lehti-ui-locale";
const SHOW_TRANSLATIONS_STORAGE_KEY = "kieli-lehti-show-translations";
const LEGACY_TRANSLATION_MODE_STORAGE_KEY = "kieli-lehti-translation-mode";
const ONBOARDING_DISMISSED_KEY = "kieli-lehti-onboarding-dismissed";
const SHOW_SYLLABLES_STORAGE_KEY = "kieli-lehti-show-syllables";

function readStorageItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageItem(key: string, value: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

export function isSupportedLocale(
  value: string | null | undefined
): value is SupportedLocale {
  return value === "en" || value === "fi" || value === "ru";
}

export function readInitialLocale(): SupportedLocale {
  const saved = readStorageItem(LOCALE_STORAGE_KEY);
  if (isSupportedLocale(saved)) {
    return saved;
  }

  if (typeof navigator !== "undefined") {
    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (const lang of candidates) {
      if (!lang) continue;
      const prefix = lang.toLowerCase().split("-")[0];
      if (isSupportedLocale(prefix)) {
        return prefix;
      }
    }
  }

  return "en";
}

export function saveLocale(locale: SupportedLocale): void {
  writeStorageItem(LOCALE_STORAGE_KEY, locale);
}

/**
 * Resolves whether article translations are shown alongside Finnish text:
 * 1. Explicit boolean preference in localStorage ("1" / "0").
 * 2. Legacy preference migration ("none" -> false, otherwise true).
 * 3. Defaults to true (translations shown in the selected site language).
 */
export function readInitialShowTranslations(): boolean {
  const saved = readStorageItem(SHOW_TRANSLATIONS_STORAGE_KEY);
  if (saved === "0") return false;
  if (saved === "1") return true;

  const legacy = readStorageItem(LEGACY_TRANSLATION_MODE_STORAGE_KEY);
  if (legacy === "none") return false;

  return true;
}

export function saveShowTranslations(show: boolean): void {
  writeStorageItem(SHOW_TRANSLATIONS_STORAGE_KEY, show ? "1" : "0");
}

export function readOnboardingDismissed(): boolean {
  return readStorageItem(ONBOARDING_DISMISSED_KEY) === "1";
}

export function saveOnboardingDismissed(dismissed: boolean): void {
  writeStorageItem(ONBOARDING_DISMISSED_KEY, dismissed ? "1" : null);
}

export function readInitialShowSyllables(): boolean {
  return readStorageItem(SHOW_SYLLABLES_STORAGE_KEY) === "1";
}

export function saveShowSyllables(show: boolean): void {
  writeStorageItem(SHOW_SYLLABLES_STORAGE_KEY, show ? "1" : "0");
}
