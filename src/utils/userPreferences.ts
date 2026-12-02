const SHOW_TRANSLATIONS_STORAGE_KEY = "kieli-lehti-show-translations";
const LEGACY_TRANSLATION_MODE_STORAGE_KEY = "kieli-lehti-translation-mode";
const ONBOARDING_DISMISSED_KEY = "kieli-lehti-onboarding-dismissed";

/**
 * Resolves whether article translations are shown alongside Finnish text:
 * 1. Explicit boolean preference in localStorage ("1" / "0").
 * 2. Legacy preference migration ("none" -> false, otherwise true).
 * 3. Defaults to true (translations shown in the selected site language).
 */
export function readInitialShowTranslations(): boolean {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(SHOW_TRANSLATIONS_STORAGE_KEY);
      if (saved === "0") return false;
      if (saved === "1") return true;

      const legacy = window.localStorage.getItem(
        LEGACY_TRANSLATION_MODE_STORAGE_KEY
      );
      if (legacy === "none") return false;
    } catch {
      // Ignore storage access restrictions
    }
  }

  return true;
}

export function saveShowTranslations(show: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SHOW_TRANSLATIONS_STORAGE_KEY,
      show ? "1" : "0"
    );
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
