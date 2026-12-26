import { useTranslation } from "react-i18next";
import { useId, useRef } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import type { ReviewedImagePathCleanupStatus } from "../../utils/libraryMaintenance";
import LoadingStatus from "../shared/LoadingStatus";
import "./LibraryMaintenance.css";

export default function ImagePathCleanupPreviewDialog({
  busy,
  canClose = true,
  error,
  folder,
  progress,
  animateProgress = false,
  review,
  onConfirm,
  onClose,
  onOpenActivities,
}: {
  busy: boolean;
  canClose?: boolean;
  error?: string | null;
  folder?: string;
  progress?: string;
  animateProgress?: boolean;
  onOpenActivities?: () => void;
  review?: ReviewedImagePathCleanupStatus["review"];
  onConfirm: (token: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("settings");
  const heading = useId();
  const confirmation = useRef<HTMLElement>(null);
  useModalFocus(confirmation, onClose, canClose);
  const progressText = progress || t("impact.checking");
  return (
    <div className="modal-backdrop">
      <section
        ref={confirmation}
        tabIndex={-1}
        className="settings-card library-maintenance-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={heading}
      >
        <h2 id={heading}>{t("impact.heading")}</h2>
        {folder && (
          <p>
            {t("impact.folder")} <strong>{folder}</strong>
          </p>
        )}
        <p>{t("impact.description")}</p>
        {error ? (
          <p role="alert">{error}</p>
        ) : busy ? (
          animateProgress ? (
            <LoadingStatus>{progressText}</LoadingStatus>
          ) : (
            <p role="status">{progressText}</p>
          )
        ) : review?.paths > 0 ? (
          <>
            <ul>
              <li>{t("impact.paths", { count: review.paths })}</li>
              <li>{t("impact.photos", { count: review.photos })}</li>
              <li>
                {t("impact.faces", { count: review.faces })}
                {t("impact.including")} {t("impact.assignments", { count: review.assignments })}
              </li>
              <li>
                {t("impact.album_memberships", { count: review.album_memberships })}
                {review.album_covers > 0 &&
                  `, ${t("impact.album_covers", { count: review.album_covers })}`}
                {(review.favorites ?? 0) > 0 &&
                  `, ${t("impact.favorites", { count: review.favorites ?? 0 })}`}
              </li>
            </ul>
            <p>{t("impact.recheck")}</p>
          </>
        ) : (
          <p>{t("impact.none")}</p>
        )}
        <div className="settings-actions">
          {onOpenActivities && (
            <button type="button" className="secondary-button" onClick={onOpenActivities}>
              {t("impact.activity")}
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            data-initial-focus
            disabled={!canClose}
            onClick={onClose}
          >
            {t("impact.cancel")}
          </button>
          <button
            type="button"
            className="primary-button settings-cleanup-confirmation"
            disabled={busy || !review?.paths || Boolean(error)}
            onClick={() => review && onConfirm(review.token)}
          >
            {t("impact.remove")}
          </button>
        </div>
      </section>
    </div>
  );
}
