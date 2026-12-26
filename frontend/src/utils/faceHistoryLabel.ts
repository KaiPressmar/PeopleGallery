import i18next from "i18next";

/** The part of a history entry the labels depend on. Extra fields appear once the server sends them. */
export interface FaceHistoryLabelEntry {
  action: string;
  face_count: number;
  person_name: string | null;
  previous_name?: string | null;
  /** Names of the people the faces came from, if the server reports them. */
  source_person_names?: readonly string[] | null;
  /** A few of the affected faces, for thumbnails. */
  face_ids?: readonly number[] | null;
}

type Labeler = (name: string) => string;

/** One localized sentence for a history entry. `label` shortens full names for display. */
export function describeFaceHistoryAction(action: FaceHistoryLabelEntry, label: Labeler): string {
  // Full names: after an undo the person store may not know the other name any more.
  const quoted = (name: string | null | undefined) =>
    i18next.t("review:historyQuoted", { name: name ?? i18next.t("review:person") });
  const previous = quoted(action.previous_name);
  const current = quoted(action.person_name);
  if (action.action === "merge_persons")
    return i18next.t("review:historyMerge", { previous, current });
  if (action.action === "rename_person") {
    return action.previous_name === action.person_name
      ? i18next.t("review:historyNamesEdited", { current })
      : i18next.t("review:historyRename", { previous, current });
  }
  const faces = i18next.t("review:faces", { count: action.face_count });
  if (action.action === "assign_person" || action.action === "accept_person_batch") {
    return i18next.t(
      action.action === "assign_person" ? "review:historyAssign" : "review:historyBatch",
      {
        faces,
        name: action.person_name ? label(action.person_name) : i18next.t("review:person"),
      },
    );
  }
  const keys = {
    accept_person_suggestions: "review:historySuggestions",
    accept_review_suggestions: "review:historyReview",
    move_to_unnamed: "review:historyUnnamed",
    restore_to_review: "review:historyRestore",
    split_weak_pair: "review:historySplit",
    confirm_weak_pair: "review:historyPair",
    trust_example: "review:historyTrust",
    untrust_example: "review:historyUntrust",
    reject_person: "review:historyRejected",
    mark_unknown_person: "review:historyUnknown",
  } as const;
  const key = Object.prototype.hasOwnProperty.call(keys, action.action)
    ? keys[action.action as keyof typeof keys]
    : "review:historyNotFace";
  return i18next.t(key, { faces });
}

/**
 * "Von „Anna Müller“" or "Von „Anna Müller“, „Ben Beispiel“ und 2 weiteren"; empty when the source is unknown.
 *
 * The entry records full names, and so does this line: a short label is the person's name today, so a nickname
 * or a shortened first name set later would rewrite what an older entry says. `_label` is still accepted so
 * callers need not change; it is deliberately unused.
 */
export function describeHistorySource(
  names: readonly string[] | null | undefined,
  _label?: Labeler,
): string {
  const unique = [...new Set((names ?? []).filter(Boolean))];
  if (unique.length === 0) return "";
  const shown = unique.slice(0, 2).map((name) => i18next.t("review:historyQuoted", { name }));
  const rest = unique.length - shown.length;
  if (rest > 0)
    return i18next.t("review:historyExtraSources", { names: shown.join(", "), other: rest });
  return i18next.t("review:historySources", {
    names: new Intl.ListFormat(i18next.language).format(shown),
  });
}

export const HISTORY_PAGE_SIZE = 10;
export const HISTORY_MAX_ENTRIES = 50;
export const HISTORY_THUMBNAILS = 4;

/** The server returns at most `limit` entries; a full page means there may be more. */
export function canShowMoreHistory(entryCount: number, limit: number): boolean {
  return limit < HISTORY_MAX_ENTRIES && entryCount >= limit;
}

/** "Mehr anzeigen" asks for one more page of entries, never more than the server keeps. */
export function nextHistoryLimit(limit: number): number {
  return Math.min(HISTORY_MAX_ENTRIES, Math.max(HISTORY_PAGE_SIZE, limit) + HISTORY_PAGE_SIZE);
}
