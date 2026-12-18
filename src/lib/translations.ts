import { DEFAULT_LANGUAGE } from '../config/env';

export const LANGUAGE_CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/;

export interface Translated {
  language: string;
}

// Verification metadata is informational; it does not control content visibility.
export const visibleTranslations = () => ({});

/** Returns the requested language, falling back to English when it is missing. */
export function pickTranslation<T extends Translated>(items: T[], language: string) {
  const exact = items.find((item) => item.language === language);
  if (exact) return { translation: exact, isFallback: false };
  const fallback = items.find((item) => item.language === DEFAULT_LANGUAGE);
  return { translation: fallback, isFallback: Boolean(fallback) };
}
