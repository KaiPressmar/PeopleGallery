import i18n, { type Resource } from "i18next";
import { initReactI18next } from "react-i18next";
import de from "./common/de.json";
import en from "./common/en.json";
import { preference, resolveLocale, type Preference } from "./locale";

type LanguageBridge = {
  set_language_preference?: (language: Preference) => Promise<boolean>;
};

const storageKey = "face-manager.language";
let choice: Preference = "system";
let desktop = false;
let preview = false;
let languages: readonly string[] = [];
export const selectedLanguage = () => choice;
export const isDesktop = () => desktop;

export function initializeLanguage(entry: "app" | "lan" | "preview", resources: Resource) {
  // Only the documentation build exposes the real picker to the capture script.
  if (import.meta.env.MODE === "readme") {
    Object.assign(window, { chooseReadmeLanguage: chooseLanguage });
  }
  const params = new URLSearchParams(location.search);
  preview = entry === "preview";
  desktop = entry === "app" && params.has("desktopLanguage");
  languages = desktop ? [params.get("desktopLocale") ?? navigator.language] : navigator.languages;
  if (desktop) choice = preference(params.get("desktopLanguage"));
  else if (!preview) {
    try {
      choice = preference(localStorage.getItem(storageKey));
    } catch {
      choice = "system";
    }
  }

  i18n.on("languageChanged", (language) => {
    document.documentElement.lang = language;
    if (entry === "app") {
      const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (description) description.content = i18n.t("appDescription");
    }
    if (entry === "lan") document.title = i18n.t("lan:title");
  });
  // Both languages are bundled. Do not fetch catalogs on startup or remount
  // the workspace when switching languages.
  void i18n.use(initReactI18next).init({
    initAsync: false,
    lng: resolveLocale(choice, languages),
    fallbackLng: "en",
    defaultNS: "common",
    ns: ["common", ...Object.keys(resources.en)],
    resources: { en: { common: en, ...resources.en }, de: { common: de, ...resources.de } },
    interpolation: { escapeValue: false },
  });
}

export async function chooseLanguage(next: Preference): Promise<boolean> {
  choice = next;
  await i18n.changeLanguage(resolveLocale(next, languages));
  if (preview) return true;
  try {
    if (desktop) {
      const bridge = (window as Window & { pywebview?: { api?: LanguageBridge } }).pywebview?.api;
      if (!(await bridge?.set_language_preference?.(next))) return false;
      const url = new URL(location.href);
      url.searchParams.set("desktopLanguage", next);
      history.replaceState(history.state, "", url);
    } else {
      localStorage.setItem(storageKey, next);
    }
    return true;
  } catch {
    return false;
  }
}
