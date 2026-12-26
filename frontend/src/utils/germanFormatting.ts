const germanNumber = new Intl.NumberFormat("de-DE");

/** Legacy callers default to German until their feature is migrated. */
export function formatCount(count: number, locale = "de-DE"): string {
  return locale === "de-DE" ? germanNumber.format(count) : count.toLocaleString(locale);
}

export function countWithLabel(
  count: number,
  singular: string,
  plural: string,
  locale = "de-DE",
): string {
  return `${formatCount(count, locale)} ${count === 1 ? singular : plural}`;
}
