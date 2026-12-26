import { useTranslation } from "react-i18next";
import { Icon } from "../shared/Icon";
import type { MouseEvent } from "react";
import type { ReviewView } from "../../utils/navigation";
import { navigationHash } from "../../utils/navigation";
import ActionPopover from "../shared/ActionPopover";
import "./person-workspace-navigation.css";

const sections = [
  ["directory", "photos"],
  ["people", "checkAssignments"],
] as const;

const reviewTools = [
  ["suggestions", "matchingFaces", "compareNew"],
  ["assignments", "possibleErrors", "checkHints"],
  ["outliers", "outliers", "leastSimilar"],
] as const;

export type PersonSection = (typeof sections)[number][0] | (typeof reviewTools)[number][0];
type PersonDestination = { reviewView: ReviewView; personId?: number; assignmentMode?: "outliers" };

const destination = (view: PersonSection, personId?: number): PersonDestination =>
  view === "outliers"
    ? { reviewView: "assignments", personId, assignmentMode: "outliers" }
    : { reviewView: view, personId };

export default function PersonWorkspaceNavigation({
  personId,
  section,
  onNavigate,
}: {
  personId: number;
  section: PersonSection;
  onNavigate: (target: PersonDestination) => void;
}) {
  const { t } = useTranslation("review");
  function follow(event: MouseEvent<HTMLAnchorElement>, target: PersonDestination) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    if (window.location.hash === event.currentTarget.hash) return;

    const link = event.currentTarget;
    const scrollPane = link.closest<HTMLElement>(".page-content");
    link.focus({ preventScroll: true });
    onNavigate(target);
    if (target.personId !== undefined) scrollPane?.scrollTo({ top: 0 });
  }

  const activeTool = reviewTools.find(([view]) => view === section);

  return (
    <nav className="person-workspace-navigation" aria-label={t("profileNav")}>
      <a
        className="person-workspace-navigation__parent"
        href={navigationHash({ page: "review", reviewView: "directory" })}
        onClick={(event) => follow(event, { reviewView: "directory" })}
      >
        <Icon name="back" size={16} /> {t("allPeople")}
      </a>
      <ul className="person-workspace-navigation__sections">
        {sections.map(([view, label]) => (
          <li key={view}>
            <a
              id={`person-${personId}-section-${view}`}
              href={navigationHash({ page: "review", ...destination(view, personId) })}
              aria-current={
                section === view ? "page" : view === "people" && activeTool ? "true" : undefined
              }
              onClick={(event) => follow(event, destination(view, personId))}
            >
              {t(label)}
            </a>
          </li>
        ))}
      </ul>
      <ActionPopover
        key={section}
        label={activeTool ? t(activeTool[1]) : t("moreReviews")}
        panelLabel={t("moreReviews")}
      >
        {reviewTools.map(([view, label, detail]) => (
          <button
            key={view}
            className="secondary-button person-workspace-navigation__tool"
            type="button"
            aria-label={t(label)}
            aria-current={view === section ? "page" : undefined}
            onClick={() => onNavigate(destination(view, personId))}
          >
            <span>
              {t(label)}
              <small>{t(detail)}</small>
            </span>
          </button>
        ))}
      </ActionPopover>
    </nav>
  );
}
