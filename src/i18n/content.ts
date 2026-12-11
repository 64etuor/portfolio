export const LOCALES = ['ko', 'en'] as const

export type Locale = (typeof LOCALES)[number]
export type LocalizedString = Record<Locale, string>

export const DEFAULT_LOCALE: Locale = 'ko'

export function copy(ko: string, en: string): LocalizedString {
  return { ko, en }
}

export function resolveCopy(value: LocalizedString, locale: Locale): string {
  return value[locale]
}
