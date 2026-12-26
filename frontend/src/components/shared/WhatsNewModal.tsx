import { useTranslation } from "react-i18next";
import { ActionButton } from "../shared/ActionButton";
import React, { useRef } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import type { ReleaseNotes } from "../../utils/api";

type Variant = "whats-new" | "history";

interface Props {
  releases: ReleaseNotes[];
  variant?: Variant;
  onClose: () => void;
  onShowFullChangelog?: () => void;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
}

const englishSummaries: Record<string, string> = {
  "0.33.0":
    "Edit face boxes without losing assignments, name a face directly in a photo, and review uncertain matches in context. You can also hide face markers across galleries.",
};

const CATEGORY_ICONS: Record<string, string> = {
  Neu: "+",
  Verbessert: "↑",
  Behoben: "✓",
};

function formatReleaseDate(date: string | null, locale: string): string | null {
  if (!date) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
    new Date(`${date}T00:00:00`),
  );
}

const WhatsNewModal: React.FC<Props> = ({
  releases,
  variant = "whats-new",
  onClose,
  onShowFullChangelog,
  loading = false,
  error,
  onRetry,
}) => {
  const { t, i18n } = useTranslation("shell");

  const dialogRef = useRef<HTMLElement>(null);
  useModalFocus(dialogRef, onClose);

  const isHistory = variant === "history";
  const multiple = releases.length > 1;
  const latest = releases[0];

  const eyebrow = isHistory ? t("allVersions") : t("installed");
  const title = isHistory
    ? t("log")
    : multiple
      ? t("since")
      : t("releaseTitle", { version: latest?.version ?? "" }).trim();
  const subtitle = isHistory
    ? t("logIntro")
    : multiple
      ? t("versions", { count: releases.length })
      : latest
        ? (() => {
            const releaseDate = formatReleaseDate(latest.date, i18n.language);
            return releaseDate ? t("published", { date: releaseDate }) : null;
          })()
        : null;

  return (
    <div
      className="modal-backdrop whats-new-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="whats-new-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
      >
        <header className="whats-new-modal__header">
          <div>
            <span className="whats-new-modal__eyebrow">{eyebrow}</span>
            <h2 id="whats-new-title">{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            aria-label={isHistory ? t("closeLog") : t("closeNotes")}
          >
            ×
          </button>
        </header>

        <div className="whats-new-modal__content">
          {loading && <p role="status">{t("loadingNotes")}</p>}
          {error && (
            <div role="alert">
              <p>{error}</p>
              {onRetry && (
                <button type="button" className="secondary-button" onClick={onRetry}>
                  {t("retry")}
                </button>
              )}
            </div>
          )}
          {!loading && !error && releases.length === 0 && (
            <p className="whats-new-modal__empty">{t("emptyNotes")}</p>
          )}
          {releases.map((release) => {
            const releaseDate = formatReleaseDate(release.date, i18n.language);
            // A per-version heading is only useful when several versions share
            // the view; a single "what's new" release already names itself in
            // the modal title.
            const showVersionHeading = isHistory || multiple;
            return (
              <article className="whats-new-release" key={release.version}>
                {showVersionHeading && (
                  <div className="whats-new-release__heading">
                    <h3>Version {release.version}</h3>
                    {releaseDate && <span>{releaseDate}</span>}
                  </div>
                )}
                {i18n.resolvedLanguage === "en" && englishSummaries[release.version] && (
                  <p lang="en">{englishSummaries[release.version]}</p>
                )}
                {release.sections.map((section) => (
                  <section lang="de" className="whats-new-section" key={section.title}>
                    <h4>
                      <span aria-hidden="true">{CATEGORY_ICONS[section.title] ?? "•"}</span>
                      {section.title}
                    </h4>
                    <ul>
                      {section.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </article>
            );
          })}
        </div>

        <footer className="whats-new-modal__footer">
          {isHistory ? (
            <ActionButton variant="primary" onClick={onClose} autoFocus>
              {t("close")}
            </ActionButton>
          ) : (
            <>
              <p>
                {onShowFullChangelog ? (
                  <button
                    type="button"
                    className="whats-new-modal__link"
                    onClick={onShowFullChangelog}
                  >
                    {t("fullLog")}
                  </button>
                ) : (
                  t("reopen")
                )}
              </p>
              <ActionButton variant="primary" onClick={onClose} autoFocus>
                {t("continue")}
              </ActionButton>
            </>
          )}
        </footer>
      </section>
    </div>
  );
};

export default WhatsNewModal;
