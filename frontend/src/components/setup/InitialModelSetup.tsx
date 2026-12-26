import { LanguagePicker } from "../../i18n/LanguagePicker";
import ModelNotice from "./ModelNotice";
import { useTranslation } from "react-i18next";
import DownloadPolicyFeedback from "./DownloadPolicyFeedback";
import { useEffect, useRef, useState } from "react";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { useModalFocus } from "../../hooks/useModalFocus";
import SemanticSearchControls from "../visual-search/SemanticSearchControls";
import { useModelSetup } from "./useModelSetup";
import { ModelMigration, existingLibrary } from "./ModelMigration";
import "./model-setup.css";
import {
  updateVisualSearchSettings,
  visualSearchStatusLabel,
} from "../visual-search/visualSearchApi";
import { FaceModelSetup } from "./ModelPackageControls";
import { useModelPackage } from "./useModelPackage";

export default function InitialModelSetup({ onDismiss }: { onDismiss: (defer: boolean) => void }) {
  const { t } = useTranslation("settings");
  const { values, setPreference, pendingKeys } = useUiPreferences();
  const [repair, setRepair] = useState(false);
  const face = useModelPackage("face");
  const setup = useModelSetup();
  const { semantic, index } = setup;
  const [visualError, setVisualError] = useState("");
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLElement>(null);

  const [choseSetup, setChoseSetup] = useState(false);
  const migration = !choseSetup && existingLibrary(face, setup);
  const needsSetup = face.installed === false || semantic.status?.model_installed === false;
  const statusFailed = Boolean(face.readError || semantic.error || index.error);
  const known =
    !statusFailed && face.installed !== undefined && Boolean(semantic.status && index.status);
  const [automatic, setAutomatic] = useState<"search" | "all">();
  const ready = Boolean(face.installed && setup.ready);
  useEffect(() => {
    if (!migration && known && needsSetup) setOpen(true);
  }, [migration, known, needsSetup]);
  useEffect(() => {
    if (
      automatic &&
      !pendingKeys.includes("automatic_model_downloads") &&
      (ready || (automatic === "search" && setup.ready))
    )
      onDismiss(false);
  }, [automatic, ready, setup.ready, pendingKeys, onDismiss]);
  const onClose = () => onDismiss(migration || statusFailed);
  useModalFocus(dialog, onClose, true, open && !migration);
  if (statusFailed && !open)
    return (
      <ModelNotice label={t("setup.title")}>
        <p role="alert">{t("setup.statusError")}</p>
        <div className="settings-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              face.retry();
              setup.retry();
            }}
          >
            {t("setup.retryStatus")}
          </button>
          <button type="button" className="secondary-button" onClick={onClose}>
            {t("setup.later")}
          </button>
        </div>
      </ModelNotice>
    );
  if (
    migration &&
    known &&
    !face.installed &&
    !face.buffalo_installed &&
    face.migration?.existing &&
    !face.migration.pending &&
    !semantic.status?.model_installed &&
    !semantic.status?.enabled &&
    !index.status?.enabled
  ) {
    return (
      <ModelNotice label={t("setup.discover")}>
        <strong>{t("setup.discoverTitle")}</strong>
        <p>{t("setup.discoverBody")}</p>
        <div className="settings-actions">
          <button type="button" className="primary-button" onClick={() => setChoseSetup(true)}>
            {t("setup.start")}
          </button>
          <button type="button" className="secondary-button" onClick={() => onDismiss(false)}>
            {t("nav.close")}
          </button>
        </div>
      </ModelNotice>
    );
  }
  if (migration)
    return known ? <ModelMigration face={face} setup={setup} onClose={onClose} /> : null;
  if (!open) return null;
  const searchBytes = semantic.status?.model_installed
    ? 0
    : (semantic.status?.model_bytes ?? 377366538);
  const bytes = searchBytes + (face.installed ? 0 : face.downloadBytes);
  const offerRepair = values.automatic_model_downloads === "off";
  function start(mode: "search" | "all") {
    if (!known || setup.loading || face.busy || setup.busy) return;
    setAutomatic(mode);
    if (offerRepair && repair)
      setPreference("automatic_model_downloads", setup.ready ? "face" : mode);
    if (mode === "all" && !face.installed) void face.install();
    if (!setup.ready) void setup.start();
  }
  const busy = setup.busy || face.busy;
  return (
    <div className="modal-backdrop">
      <section
        className="update-modal model-setup"
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-setup-title"
        aria-describedby="model-setup-description"
      >
        <header className="update-modal__header model-setup__header">
          <div>
            <h2 id="model-setup-title">{t("setup.title")}</h2>
            <p id="model-setup-description">{t("setup.description")}</p>
          </div>
        </header>
        <div className="update-modal__content model-setup__cards">
          <LanguagePicker />
          {bytes > 0 && <span>{t("setup.ip")}</span>}
          {!face.installed && <span>{t("setup.biometric")}</span>}
          {bytes > 0 && offerRepair && (
            <label className="model-setup-repair">
              <input
                type="checkbox"
                checked={repair}
                disabled={busy}
                onChange={(event) => setRepair(event.currentTarget.checked)}
              />
              {t("setup.repairOptIn")}
            </label>
          )}
          {offerRepair && repair && <p>{t("setup.future")}</p>}
          <div className="settings-actions">
            {!setup.ready && (
              <button
                type="button"
                className="primary-button"
                disabled={busy || !known || setup.loading}
                onClick={() => start("search")}
              >
                {searchBytes > 0
                  ? t("setup.searchWithSize", { size: Math.round(searchBytes / 1e6) })
                  : t("setup.title")}
              </button>
            )}
            {!face.installed && (
              <button
                type="button"
                className={setup.ready ? "primary-button" : "secondary-button"}
                disabled={busy || !known || setup.loading}
                onClick={() => start("all")}
              >
                {t(setup.ready ? "setup.personWithSize" : "setup.allWithSize", {
                  size: Math.round(bytes / 1e6),
                })}
              </button>
            )}
          </div>
          <DownloadPolicyFeedback />
          {busy && <p role="status">{t("setup.busy")}</p>}
          {setup.ready && !face.installed && <p role="status">{t("setup.installed")}</p>}
          {(face.error || setup.error) && <p role="alert">{face.error || setup.error}</p>}
          <details className="model-setup-options">
            <summary>{t("setup.options")}</summary>
            <section className="settings-card" aria-label={t("setup.similar")}>
              <h3 className="settings-card__title">{t("setup.similar")}</h3>
              {!index.status?.model_installed && !semantic.status?.model_installed && (
                <p>{t("setup.installTip")}</p>
              )}
              {(index.status?.model_installed || semantic.status?.model_installed) &&
                index.status &&
                (index.status.enabled ? (
                  <p>{visualSearchStatusLabel(index.status)}</p>
                ) : (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={index.busy}
                    onClick={async () => {
                      setVisualError("");
                      try {
                        await index.change(() => updateVisualSearchSettings({ enabled: true }));
                      } catch {
                        setVisualError(t("setup.visualError"));
                      }
                    }}
                  >
                    {t("setup.enableVisual")}
                  </button>
                ))}
              {visualError && <p role="alert">{visualError}</p>}
            </section>
            <section className="settings-card" aria-label={t("setup.content")}>
              <h3 className="settings-card__title">{t("setup.content")}</h3>
              <SemanticSearchControls state={semantic} onLeave={onClose} />
            </section>
            <section className="settings-card" aria-label={t("setup.face")}>
              <h3 className="settings-card__title">{t("setup.face")}</h3>
              <FaceModelSetup model={face} onLeave={onClose} />
            </section>
          </details>
        </div>
        <footer className="update-modal__footer model-setup__footer">
          {!ready && <p>{t("setup.laterHelp")}</p>}
          <button type="button" className="secondary-button" data-initial-focus onClick={onClose}>
            {busy
              ? t("setup.background")
              : ready || setup.ready
                ? t("setup.done")
                : t("setup.defer")}
          </button>
        </footer>
      </section>
    </div>
  );
}
