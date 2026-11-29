import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { enMessages } from "./locales/en";
import { fiMessages } from "./locales/fi";
import { ruMessages } from "./locales/ru";
import {
  SUPPORTED_LOCALES,
  type PluralForms,
  type SupportedLocale,
  type TranslationMessages,
} from "./types";

const LOCALE_STORAGE_KEY = "kieli-lehti-ui-locale";

const MESSAGE_CATALOG: Record<SupportedLocale, TranslationMessages> = {
  en: enMessages,
  fi: fiMessages,
  ru: ruMessages,
};

function isSupportedLocale(value: string | null | undefined): value is SupportedLocale {
  return value === "en" || value === "fi" || value === "ru";
}

function detectInitialLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions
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

export function interpolate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{{${key}}}`
  );
}

export function selectPluralForm(
  count: number,
  forms: PluralForms,
  locale: SupportedLocale
): string {
  const abs = Math.abs(count);
  if (locale === "ru") {
    const mod10 = abs % 10;
    const mod100 = abs % 100;
    if (mod10 === 1 && mod100 !== 11) return forms.one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return forms.few ?? forms.many;
    }
    return forms.many;
  }
  return abs === 1 ? forms.one : forms.many;
}

interface I18nContextValue {
  locale: SupportedLocale;
  setLocale: (next: SupportedLocale) => void;
  messages: TranslationMessages;
  t: (template: string, vars?: Record<string, string | number>) => string;
  plural: (count: number, forms: PluralForms) => string;
  formatDate: (isoDate: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(() =>
    detectInitialLocale()
  );

  const setLocale = useCallback((next: SupportedLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const messages = MESSAGE_CATALOG[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = messages.meta.pageTitle;
  }, [locale, messages.meta.pageTitle]);

  const t = useCallback(
    (template: string, vars?: Record<string, string | number>) =>
      vars ? interpolate(template, vars) : template,
    []
  );

  const plural = useCallback(
    (count: number, forms: PluralForms) => selectPluralForm(count, forms, locale),
    [locale]
  );

  const formatDate = useCallback(
    (isoDate: string) => {
      const d = new Date(isoDate);
      if (Number.isNaN(d.getTime())) return isoDate;
      const bcp47 =
        SUPPORTED_LOCALES.find((item) => item.id === locale)?.bcp47 ?? "en-GB";
      return new Intl.DateTimeFormat(bcp47, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d);
    },
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      messages,
      t,
      plural,
      formatDate,
    }),
    [locale, setLocale, messages, t, plural, formatDate]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}
