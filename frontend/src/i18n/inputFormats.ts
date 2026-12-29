export type DateInputFormat = "dmy" | "mdy" | "iso";
export type DatePreference = DateInputFormat | "system";
export type DecimalPreference = "comma" | "point" | "system";

export function systemLocale() {
  const hint =
    typeof location !== "undefined" && new URLSearchParams(location.search).get("desktopLocale");
  if (hint) {
    try {
      return new Intl.Locale(hint).baseName;
    } catch {
      // Ignore malformed locale tags from older desktop launchers.
    }
  }
  return navigator.language;
}

export function resolveDateFormat(pref: DatePreference, locale?: string): DateInputFormat {
  if (pref !== "system") return pref;
  const first = new Intl.DateTimeFormat(locale ?? systemLocale(), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    calendar: "gregory",
  })
    .formatToParts(new Date(2025, 11, 31))
    .find((part) => ["day", "month", "year"].includes(part.type));
  return first?.type === "month" ? "mdy" : first?.type === "day" ? "dmy" : "iso";
}

export function formatInputDate(iso: string, format: DateInputFormat) {
  if (!iso || format === "iso") return iso;
  const [year, month, day] = iso.split("-");
  if (!day) return month + (format === "dmy" ? "." : "/") + year;
  return format === "dmy" ? [day, month, year].join(".") : [month, day, year].join("/");
}

export const inputDateHint = (format: DateInputFormat) => formatInputDate("2025-12-31", format);

/** Interpret calendar components directly. Never parse ambiguous dates via Date.parse. */
export function parseInputDate(
  input: string,
  format: DateInputFormat,
  monthOnly = false,
): string | null {
  const value = input.trim();
  if (!value) return "";
  const iso = (monthOnly ? /^(\d{4})-(\d{2})$/ : /^(\d{4})-(\d{2})-(\d{2})$/).exec(value);
  let year, month, day;
  if (iso) [, year, month, day] = iso;
  else if (format === "iso") {
    const compact = (monthOnly ? /^(\d{4})(\d{2})$/ : /^(\d{4})(\d{2})(\d{2})$/).exec(value);
    if (!compact) return null;
    [, year, month, day] = compact;
  } else {
    const local = (monthOnly ? /^(\d{2})([./]?)(\d{4})$/ : /^(\d{2})([./]?)(\d{2})\2(\d{4})$/).exec(
      value,
    );
    if (!local || (local[2] && local[2] !== (format === "dmy" ? "." : "/"))) return null;
    year = monthOnly ? local[3] : local[4];
    month = monthOnly || format === "mdy" ? local[1] : local[3];
    day = format === "mdy" ? local[3] : local[1];
  }
  const normalized = year + "-" + month + "-" + (monthOnly ? "01" : day);
  const date = new Date(normalized + "T00:00:00Z");
  if (
    year === "0000" ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== normalized
  )
    return null;
  return monthOnly ? normalized.slice(0, 7) : normalized;
}
