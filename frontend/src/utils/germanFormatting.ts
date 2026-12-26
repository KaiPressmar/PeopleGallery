import i18n from "i18next";

const germanNumber = new Intl.NumberFormat("de-DE");

/** Use the active UI language; standalone callers can supply a regional locale. */
export function formatCount(count: number, locale = i18n.language || "de-DE"): string {
  return locale === "de-DE" ? germanNumber.format(count) : count.toLocaleString(locale);
}

export function countWithLabel(
  count: number,
  singular: string,
  plural: string,
  locale = i18n.language || "de-DE",
): string {
  return `${formatCount(count, locale)} ${count === 1 ? singular : plural}`;
}
