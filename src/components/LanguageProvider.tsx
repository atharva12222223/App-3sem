"use client";

// Language context. Only English and Hindi are offered for now, because
// those are the languages actually present in the UI strings (English text
// with Hindi hints). Offering more languages in the toggle before real
// translations exist would mislead users. When i18n dictionaries land
// (next-intl / react-i18next), extend Locale + LOCALES here.
import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Locale = "en" | "hi";

export const LOCALES: { id: Locale; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
];

const STORAGE_KEY = "sv_locale";

type LanguageCtx = { locale: Locale; setLocale: (l: Locale) => void };

const Ctx = createContext<LanguageCtx>({ locale: "en", setLocale: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  // Restore the saved choice and keep <html lang> in sync for screen
  // readers and browser translation.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "hi") {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // storage unavailable — default stays English
    }
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    document.documentElement.lang = l;
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // ignore — choice simply won't persist
    }
  };

  return <Ctx.Provider value={{ locale, setLocale }}>{children}</Ctx.Provider>;
}

export const useLanguage = () => useContext(Ctx);
