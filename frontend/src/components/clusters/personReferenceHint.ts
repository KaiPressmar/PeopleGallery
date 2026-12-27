import i18next from "i18next";
import type { PersonBatchReferences } from "../../utils/api";

/** Why a person gets no single-face proposals; null when the voting faces suffice or the numbers are unknown. */
export function personReferenceHint(
  references: PersonBatchReferences | null | undefined,
  name: string,
  groupSuggestionCount: number,
): string | null {
  if (!references || references.captures >= references.needed) return null;
  const hint =
    i18next.t("review:individualSuggestionsNeed", { faces: references.needed, name }) +
    i18next.t("review:individualSuggestionsCount", { available: references.captures });
  return groupSuggestionCount > 0 ? i18next.t("review:moreSingleGroups", { summary: hint }) : hint;
}
