import { useTranslation } from "react-i18next";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import type { AppPage } from "../../utils/navigation";
import {
  helpTopics,
  introduction,
  type HelpAdvance,
  type HelpDestination,
  type HelpTopic,
} from "./helpTopics";
import { useHelpSpotlight } from "./useHelpSpotlight";
import "./HelpTour.css";

const shortcuts = [
  "scope",
  "filters",
  "add",
  "activities",
  "sidebar",
  "history",
  "zoom",
  "undo",
  "sections",
  "menus",
  "ends",
  "clear",
  "mapZoom",
  "area",
  "fix",
  "help",
] as const;
const topics = Object.entries(helpTopics);
const noAnchor: string[] = [];
const helpAnchor = ["help"];

type View = "shortcuts" | "menu" | "introduction" | "topic";

interface HelpTourProps {
  onClose: () => void;
  onOpenPage: (destination: HelpDestination) => void;
  onAdvance: (destination: HelpAdvance, next: () => void) => void;
  onReturnToTopics: () => void;
  onShowWorkspace: (page: AppPage) => void;
  currentTopic: HelpTopic;
  startShortcuts: boolean;
  startIntroduction: boolean;
  choosingTrip: boolean;
  emptyPhotoLibrary: boolean;
  introductionStep: number;
  introductionResumable: boolean;
  introductionDone: boolean;
  onIntroductionStep: (index: number) => void;
  onIntroductionCompleted: () => void;
  onIntroductionSkipped: () => void;
}

export default function HelpTour({
  onClose,
  onOpenPage,
  onAdvance,
  onReturnToTopics,
  onShowWorkspace,
  currentTopic,
  startShortcuts,
  startIntroduction,
  choosingTrip,
  emptyPhotoLibrary,
  introductionStep,
  introductionResumable,
  introductionDone,
  onIntroductionStep,
  onIntroductionCompleted,
  onIntroductionSkipped,
}: HelpTourProps) {
  const { t } = useTranslation("help");
  const [view, setView] = useState<View>(
    startShortcuts ? "shortcuts" : startIntroduction ? "introduction" : "menu",
  );
  const [topic, setTopic] = useState(currentTopic);
  const [index, setIndex] = useState(startIntroduction ? introductionStep : 0);
  const layer = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const spotlight = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const steps = view === "introduction" ? introduction : helpTopics[topic].steps;
  const step = view === "menu" || view === "shortcuts" ? undefined : steps[index];
  const action = step?.action;
  const advance = step?.advance;
  const note = step?.note ?? (emptyPhotoLibrary ? step?.emptyLibraryNote : undefined);
  const title =
    view === "shortcuts"
      ? t("shortcuts")
      : view === "menu"
        ? t("menu")
        : view === "introduction"
          ? t("guide")
          : t(helpTopics[topic].title);
  const isLastStep = index === steps.length - 1;

  useModalFocus(dialog, onClose, true, !choosingTrip);
  useHelpSpotlight(
    layer,
    dialog,
    spotlight,
    view === "shortcuts" ? noAnchor : (step?.anchors ?? helpAnchor),
    !choosingTrip,
  );
  useLayoutEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
    (stepHeading.current ?? heading.current)?.focus({ preventScroll: true });
  }, [view, index, choosingTrip]);

  const show = (next: View) => {
    if (next === "menu") onReturnToTopics();
    setIndex(next === "introduction" && introductionResumable ? introductionStep : 0);
    setView(next);
    if (next === "introduction" && !introductionResumable) onIntroductionStep(0);
    if (next === "topic") {
      const workspace = helpTopics[topic].workspace;
      if (workspace) onShowWorkspace(workspace);
    }
  };

  const next = () => {
    const advanceStep = () => {
      if (isLastStep) {
        if (view === "introduction") onIntroductionCompleted();
        onClose();
      } else {
        setIndex(index + 1);
        if (view === "introduction") onIntroductionStep(index + 1);
      }
    };
    if (advance) onAdvance(advance.destination, advanceStep);
    else advanceStep();
  };

  if (choosingTrip) return null;

  return (
    <div ref={layer} className="help-tour-backdrop">
      <div ref={spotlight} className="help-tour__spotlight" aria-hidden="true" />
      <section
        ref={dialog}
        className="help-tour"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
      >
        <header className="help-tour__header">
          <h2
            id={`${id}-title`}
            ref={heading}
            tabIndex={-1}
            data-initial-focus={!step || undefined}
          >
            {title}
          </h2>
          <button
            type="button"
            className="help-tour__close"
            aria-label={t("close")}
            onClick={onClose}
          >
            ×
          </button>
        </header>
        {view === "shortcuts" ? (
          <div className="help-tour__content">
            <dl className="help-tour__keys">
              {shortcuts.map((id) => (
                <div key={id}>
                  <dt>{t(`shortcut_${id}`)}</dt>
                  <dd>
                    <kbd>{t(`keys_${id}`)}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => show("menu")}>
              {t("allTopics")}
            </button>
          </div>
        ) : step ? (
          <>
            <div className="help-tour__content">
              <p className="help-tour__progress" id={`${id}-progress`}>
                {t("progress", { step: index + 1, total: steps.length })}
              </p>
              <div className="help-tour__progress-track" aria-hidden="true">
                <span style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
              </div>
              <h3
                ref={stepHeading}
                tabIndex={-1}
                data-initial-focus
                aria-describedby={`${id}-progress`}
              >
                {t(step.title)}
              </h3>
              <p className="help-tour__description">{t(step.text)}</p>
              {note && <p className="help-tour__note">{t(note)}</p>}
              {action && (
                <button
                  type="button"
                  className="help-tour__action"
                  onClick={() => onOpenPage(action.destination)}
                >
                  {t(action.label)}
                </button>
              )}
            </div>
            <footer className="help-tour__footer">
              <button type="button" className="help-tour__topics" onClick={() => show("menu")}>
                {t("allTopics")}
              </button>
              <div className="help-tour__navigation">
                {view === "introduction" && (
                  <button
                    type="button"
                    onClick={() => {
                      onIntroductionSkipped();
                      onClose();
                    }}
                  >
                    {t("skipIntro")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => {
                    setIndex(index - 1);
                    if (view === "introduction") onIntroductionStep(index - 1);
                  }}
                >
                  {t("back")}
                </button>
                <button type="button" className="help-tour__primary" onClick={next}>
                  {advance ? t(advance.label) : isLastStep ? t("done") : t("next")}
                </button>
              </div>
            </footer>
          </>
        ) : (
          <div className="help-tour__content help-tour__menu">
            <label className="help-tour__topic">
              <span>{t("topic")}</span>
              <select value={topic} onChange={(event) => setTopic(event.target.value as HelpTopic)}>
                {topics.map(([key, { title }]) => (
                  <option key={key} value={key}>
                    {t(title)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={introductionDone ? "help-tour__primary" : undefined}
              onClick={() => show("topic")}
            >
              {t("showTips")}
            </button>
            <button
              type="button"
              className="help-tour__keys-button"
              aria-keyshortcuts="Alt+K"
              onClick={() => show("shortcuts")}
            >
              {t("shortcuts")}
              <kbd>Alt+K</kbd>
            </button>
            <div className="help-tour__introduction">
              <button
                type="button"
                className={introductionDone ? undefined : "help-tour__primary"}
                onClick={() => show("introduction")}
              >
                {introductionResumable ? t("resume") : t("start")}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
