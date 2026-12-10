"use client"

import { createContext, useContext, type ReactNode } from "react"
import { DEFAULT_LOCALE, localizePath, type Locale } from "./i18n"

export const LocaleContext = createContext<Locale>(DEFAULT_LOCALE)

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

export function useLocale(): Locale {
  try {
    return useContext(LocaleContext)
  } catch {
    return DEFAULT_LOCALE
  }
}

export function useLocalizedPath() {
  const locale = useLocale()
  return (path: string) => localizePath(path, locale)
}
