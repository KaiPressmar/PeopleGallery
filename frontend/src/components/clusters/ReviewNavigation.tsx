import { useTranslation } from "react-i18next";
import { preloadWorkspace } from "../layout/workspaceModules";
import { useReviewTotals, type ReviewCount, type ReviewTotals } from "./useReviewTotals";
import { navigationHash } from "../../utils/navigation";
import { SectionNavigation } from "../shared/SectionNavigation";
import ReviewPlaceholder from "./ReviewPlaceholder";
import "./review-navigation.css";

const sectionIcons = {
  directory: "people",
  suggestions: "suggestion",
  open: "unknown",
  assignments: "inspect",
  archive: "archive",
  shared: "check",
  people: "user",
} as const;
type Destination = keyof typeof sectionIcons;
export type ReviewNavigationTarget = Exclude<Destination, "shared">;

interface Props {
  current: Destination;
  /** A missing value means the source does not report this total. Null means loading. */
  counts?: ReviewTotals;
  loading?: boolean;
  sharedLibraryConfigured?: boolean;
  onSelect: (target: ReviewNavigationTarget) => void;
}

const helpAnchor = (target: Destination) =>
  target === "suggestions" ? "suggestions" : target === "open" ? "unnamed" : undefined;

const countLabels = {
  suggestions: "total_suggestions",
  open: "total_open",
  directory: "total_directory",
  assignments: "total_assignments",
  archive: "total_archive",
  shared: undefined,
  people: undefined,
} as const;

/** Keep the same heading and usable section links while a lazy workspace loads. */
export function ReviewLoading(props: Props) {
  const { t } = useTranslation("review");
  return (
    <section className="review-loading">
      <header>
        <h1 tabIndex={-1} data-workspace-entry-heading>
          {t("people")}
        </h1>
      </header>
      <ReviewNavigation {...props} loading />
      <ReviewPlaceholder portraits={props.current === "directory"} toolbar>
        {t("loadingSection")}
      </ReviewPlaceholder>
    </section>
  );
}

/** The same ordered destinations on every library-wide people page. */
export default function ReviewNavigation({
  current,
  counts,
  loading,
  sharedLibraryConfigured,
  onSelect,
}: Props) {
  const { t } = useTranslation("review");
  const totals: Partial<Record<Destination, ReviewCount>> = useReviewTotals(
    current,
    counts,
    loading,
  );
  const targets = (Object.keys(sectionIcons) as Destination[]).filter((target) => {
    if (target === "shared") return sharedLibraryConfigured || current === target;
    // Old bookmarks can still open the legacy cross-person editor.
    return target !== "people" || current === target;
  });

  return (
    <SectionNavigation
      label={t("reviewAreas")}
      switchLabel={t("switchArea")}
      className="person-review-navigation"
      current={current}
      threshold={874 + (targets.length - 5) * 145}
      options={targets.map((target) => ({
        value: target,
        onIntent: () => preloadWorkspace("review", target),
        label: t(`section_${target}`),
        icon: sectionIcons[target],
        anchor: helpAnchor(target),
        count: totals[target],
        countLabel:
          totals[target] === "–"
            ? target === "assignments"
              ? t("incomplete")
              : t("noCount")
            : countLabels[target] && t(countLabels[target]!),
        href:
          target === "shared"
            ? navigationHash({ page: "review", reviewView: "shared" })
            : undefined,
      }))}
      onChange={(target) => {
        if (target !== "shared") onSelect(target);
      }}
    />
  );
}
