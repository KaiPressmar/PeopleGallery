export type Preference = "system" | "en" | "de";

export function preference(value: unknown): Preference {
  return value === "en" || value === "de" ? value : "system";
}

export function resolveLocale(choice: Preference, languages: readonly string[]) {
  for (const tag of languages) {
    try {
      const locale = new Intl.Locale(tag);
      if (
        (locale.language === "en" || locale.language === "de") &&
        (choice === "system" || choice === locale.language)
      )
        return locale.baseName;
    } catch {
      // Ignore malformed shell or browser language tags.
    }
  }
  return choice === "de" ? "de" : "en";
}
