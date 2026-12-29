import { useTranslation } from "react-i18next";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { formatInputDate, resolveDateFormat } from "../../i18n/inputFormats";
import type { Interpretation } from "./types";

export function SearchInterpretation({ plan }: { plan: Interpretation }) {
  const { t, i18n } = useTranslation("media");
  const { values } = useUiPreferences();
  const format = resolveDateFormat(values.date_input_format);
  const date = (iso: string) => formatInputDate(iso, format);
  const { start, end } = plan;
  const dates =
    start && end
      ? start === end
        ? date(start)
        : date(start) + " – " + date(end)
      : start
        ? t("discover.since", { date: date(start) })
        : end
          ? t("discover.until", { date: date(end) })
          : "";
  const labels = [
    plan.highlights ? t("discover.scope.highlights") : null,
    plan.count ? t("discover.limit", { amount: plan.count }) : null,
    dates,
    plan.months
      .map((m) =>
        new Intl.DateTimeFormat(i18n.language, { month: "short" }).format(new Date(2024, m - 1, 1)),
      )
      .join(", "),
    plan.people.length
      ? new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(plan.people)
      : null,
    plan.any_people.length
      ? new Intl.ListFormat(i18n.language, { type: "disjunction" }).format(plan.any_people)
      : null,
    ...plan.include.map((kind) => t(`discover.kind.${kind}`)),
    ...[
      ...plan.without_people,
      ...plan.without_terms,
      ...plan.exclude.map((kind) => t(`discover.kind.${kind}`)),
    ].map((name) => t("discover.without", { name })),
    plan.subject && !plan.fallback ? t("discover.bySubject", { value: plan.subject }) : null,
    plan.literal ? t("discover.byName", { value: plan.literal }) : null,
  ].filter(Boolean);
  if (!labels.length && !plan.ambiguous.length && !plan.fallback) return null;
  return (
    <div className="discover__meaning" role="status">
      {labels.length > 0 && (
        <div>
          <strong>{t("discover.understood")}</strong> {labels.join(" · ")}
        </div>
      )}
      {plan.ambiguous.length > 0 && (
        <div>{t("discover.ambiguous", { name: plan.ambiguous.join(", ") })}</div>
      )}
      {plan.fallback && <div>{t("discover.fallback", { value: plan.subject })}</div>}
    </div>
  );
}
