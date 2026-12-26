import { useRef } from "react";
import { useModalFocus } from "../../hooks/useModalFocus";
import { useTranslation } from "react-i18next";
import type { RestorePreview } from "../../utils/libraryMaintenance";
import "./LibraryMaintenance.css";

interface Props {
  file: File;
  preview: RestorePreview;
  recovering: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function RestoreConfirmation({
  file,
  preview,
  recovering,
  onClose,
  onConfirm,
}: Props) {
  const { t, i18n } = useTranslation("settings");
  const dialog = useRef<HTMLElement>(null);
  useModalFocus(dialog, onClose);
  return (
    <div className="modal-backdrop">
      <section
        ref={dialog}
        className="settings-card library-maintenance-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-confirm-heading"
      >
        <h2 id="restore-confirm-heading">{t("restore.title")}</h2>
        <p className="library-maintenance-filename">
          <strong>{file.name}</strong>
        </p>
        {file.lastModified > 0 && (
          <p>
            {t("restore.fileDate", {
              date: new Date(file.lastModified).toLocaleString(i18n.language, {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
          </p>
        )}
        <p>
          {t("restore.photos", { count: preview.photos })} ·{" "}
          {t("restore.people", { count: preview.people })} ·{" "}
          {t("restore.albums", { count: preview.albums })}
        </p>
        <p>{t("restore.consequences")}</p>
        {recovering ? <p>{t("restore.recovery")}</p> : <p>{t("restore.previous")}</p>}
        <p>{t("restore.paused")}</p>
        <div className="settings-actions">
          <button type="button" className="secondary-button" data-initial-focus onClick={onClose}>
            {t("restore.cancel")}
          </button>
          <button type="button" className="primary-button" onClick={onConfirm}>
            {t("restore.action")}
          </button>
        </div>
      </section>
    </div>
  );
}
