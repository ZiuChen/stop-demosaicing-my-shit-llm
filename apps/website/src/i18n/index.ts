import en from "./locales/en.ts";
import ja from "./locales/ja.ts";
import zhCN from "./locales/zh-CN.ts";

export const SUPPORTED_LOCALES = ["zh-CN", "en", "ja"] as const;
export type UiLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_LABELS: Record<UiLocale, string> = {
  "zh-CN": "简体中文",
  en: "English",
  ja: "日本語",
};

export const messages = {
  "zh-CN": zhCN,
  en,
  ja,
} as const;

const STORAGE_KEY = "sdm-ui-lang";

function matchLocale(tag: string | null | undefined): UiLocale | null {
  if (!tag) {
    return null;
  }
  const lower = tag.trim().toLowerCase();
  if (lower.startsWith("zh")) {
    return "zh-CN";
  }
  if (lower.startsWith("ja")) {
    return "ja";
  }
  if (lower.startsWith("en")) {
    return "en";
  }
  return null;
}

export function resolveInitialLocale(): UiLocale {
  if (typeof window === "undefined") {
    return "en";
  }
  const query = new URLSearchParams(window.location.search).get("lang");
  const fromQuery = matchLocale(query);
  if (fromQuery) {
    return fromQuery;
  }
  try {
    const saved = matchLocale(window.localStorage.getItem(STORAGE_KEY));
    if (saved) {
      return saved;
    }
  } catch {
    // Storage may be blocked; fall through to navigator languages.
  }
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    const matched = matchLocale(candidate);
    if (matched) {
      return matched;
    }
  }
  return "en";
}

export function persistLocale(locale: UiLocale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore blocked storage.
  }
}
