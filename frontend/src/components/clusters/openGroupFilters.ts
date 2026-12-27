import i18next from "i18next";
/** Size sorting and filtering for the „Ohne Namen“ list. Pure, so it can be tested. */
import { formatCount } from "../../utils/germanFormatting";

export type OpenGroupSort = "default" | "largest" | "smallest";
export type OpenGroupSize = "all" | "1" | "2-3" | "4-10" | "11+";

export const OPEN_GROUP_SIZES = [
  { value: "all", label: "allGroupSizes" },
  { value: "1", label: "oneGroupFace" },
  { value: "2-3", label: "twoThreeGroupFaces" },
  { value: "4-10", label: "fourTenGroupFaces" },
  { value: "11+", label: "elevenGroupFaces" },
] as const satisfies ReadonlyArray<{ value: OpenGroupSize; label: string }>;

export const OPEN_GROUP_SORTS = [
  { value: "default", label: "sort_default" },
  { value: "largest", label: "largestFirst" },
  { value: "smallest", label: "smallestFirst" },
] as const satisfies ReadonlyArray<{ value: OpenGroupSort; label: string }>;

export function matchesGroupSize(faceCount: number, size: OpenGroupSize) {
  switch (size) {
    case "1":
      return faceCount === 1;
    case "2-3":
      return faceCount >= 2 && faceCount <= 3;
    case "4-10":
      return faceCount >= 4 && faceCount <= 10;
    case "11+":
      return faceCount > 10;
    default:
      return true;
  }
}

/** Filter by size, then sort by size; equal sizes keep their original order. */
export function arrangeOpenGroups<T extends { face_count: number }>(
  groups: readonly T[],
  sort: OpenGroupSort,
  size: OpenGroupSize,
): T[] {
  const kept =
    size === "all"
      ? [...groups]
      : groups.filter((group) => matchesGroupSize(group.face_count, size));
  if (sort === "default") return kept;
  const direction = sort === "largest" ? -1 : 1;
  return kept
    .map((group, index) => ({ group, index }))
    .sort(
      (left, right) =>
        direction * (left.group.face_count - right.group.face_count) || left.index - right.index,
    )
    .map(({ group }) => group);
}

/**
 * Title of a face group: its own label, otherwise its size. The internal number is no name for
 * people; lists offer it only as a tooltip (`groupNumberLabel`).
 */
export function groupTitle(group: { cluster_label?: string | null; face_count: number }): string {
  const label = group.cluster_label?.trim();
  if (label) return label;
  return group.face_count === 1
    ? i18next.t("review:groupWith1Face")
    : i18next.t("review:groupWithFaces", {
        total: formatCount(group.face_count, i18next.language),
      });
}

/** The internal group number, for tooltips and support. */
export const groupNumberLabel = (clusterId: number) =>
  i18next.t("review:numberedGroup", { groupId: clusterId });
