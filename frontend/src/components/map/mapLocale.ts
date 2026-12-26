import i18n, { createInstance } from "i18next";
import de from "../../i18n/map/de.json";
import en from "../../i18n/map/en.json";

// Print utilities also run independently, without a mounted application.
let standalone: ReturnType<typeof createInstance> | undefined;
export function mapCopy(locale = i18n.language || "de-DE") {
  if (!i18n.isInitialized && !standalone) {
    standalone = createInstance();
    void standalone.init({
      initAsync: false,
      lng: "de",
      fallbackLng: "en",
      resources: { de: { map: de }, en: { map: en } },
      interpolation: { escapeValue: false },
    });
  }
  return (i18n.isInitialized ? i18n : standalone!).getFixedT(locale, "map");
}
