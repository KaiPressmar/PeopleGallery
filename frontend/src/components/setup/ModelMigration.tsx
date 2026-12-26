import ModelNotice from "./ModelNotice";
import { showActivity } from "../import/activityNavigation";
import { modelPackageActivityId } from "./modelPackageActivity";
import { useTranslation } from "react-i18next";
import DownloadPolicyFeedback from "./DownloadPolicyFeedback";
import { useEffect, useRef } from "react";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { useModelPackage } from "./useModelPackage";
import { useModelSetup } from "./useModelSetup";
import { downloadSemanticSearchModel } from "../visual-search/semanticSearchApi";
import type { ModelPackage } from "./useModelPackage";

type Setup = ReturnType<typeof useModelSetup>;

export function existingLibrary(face: ModelPackage, setup: Setup) {
  return Boolean(
    face.migration?.existing ||
    face.migration?.required ||
    setup.semantic.status?.migration_required ||
    setup.index.status?.migration_required,
  );
}

// Upgrades retain the selected modes and pause state. The download endpoint
// wakes the current index without enabling a previously disabled feature.
export function ModelMigration({
  face,
  setup,
  onClose,
}: {
  face: ModelPackage;
  setup: Setup;
  onClose: () => void;
}) {
  const { t } = useTranslation("settings");
  const { index, semantic } = setup;
  const needsFace =
    face.installed === false &&
    (face.buffalo_installed || (face.migration?.required && face.migration.pending > 0));
  const needsSearch =
    semantic.status?.model_installed === false &&
    (semantic.status.enabled || index.status?.enabled);
  const closeButton = useRef<HTMLButtonElement>(null);
  if (!needsFace && !needsSearch) return null;
  const bytes =
    (needsFace ? face.downloadBytes : 0) +
    (needsSearch ? (semantic.status?.model_bytes ?? 377366538) : 0);
  const busy = face.busy || setup.busy;
  const error = (needsFace && face.error) || (needsSearch && semantic.actionError);
  const feature = needsFace
    ? needsSearch
      ? "setup.upgradeAll"
      : "setup.upgradeFace"
    : "setup.upgradeSearch";
  return (
    <ModelNotice label={t("setup.upgrade")}>
      <div>
        <strong>{t(feature)}</strong>
        <p role="status">
          {busy ? t("setup.running") : t("setup.upgradeSize", { size: Math.round(bytes / 1e6) })}
        </p>
        {!busy && <p>{t("setup.upgradePolicy")}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="settings-actions">
        {!busy && (
          <button
            className="primary-button"
            type="button"
            onClick={() => {
              closeButton.current?.focus({ preventScroll: true });
              if (needsFace) void face.install();
              if (needsSearch) void semantic.change(downloadSemanticSearchModel, "download");
            }}
          >
            {error ? t("setup.retry") : t("setup.upgradeButton")}
          </button>
        )}
        {busy &&
          (face.operation?.state === "running" || semantic.modelActivity?.state === "running") && (
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                const taskId =
                  face.operation?.state === "running"
                    ? modelPackageActivityId(face.operation)
                    : "library:semantic-model";
                onClose();
                showActivity(taskId);
              }}
            >
              {t("setup.activity")}
            </button>
          )}
        <button ref={closeButton} className="secondary-button" type="button" onClick={onClose}>
          {busy ? t("setup.hide") : t("setup.later")}
        </button>
      </div>
    </ModelNotice>
  );
}

// One attempt per launch. Do not retry failed transfers in a polling loop or
// turn a disabled search back on. A status failure never means "missing".
export function AutomaticModelDownloads() {
  const {
    values: { automatic_model_downloads: policy },
  } = useUiPreferences();
  const face = useModelPackage("face");
  const { semantic, index } = useModelSetup();
  const checked = useRef(false);
  useEffect(() => {
    if (
      checked.current ||
      !semantic.status ||
      !index.status ||
      face.installed === undefined ||
      face.readError ||
      semantic.error ||
      index.error
    )
      return;
    checked.current = true;
    if ((policy === "all" || policy === "face") && !face.installed && !face.busy)
      void face.install();
    if (
      (policy === "all" || policy === "search") &&
      !semantic.busy &&
      !semantic.status.model_operation &&
      semantic.status.model_health === "missing" &&
      (semantic.status.enabled || index.status.enabled)
    )
      void semantic.change(downloadSemanticSearchModel, "download");
  }, [policy, face, index, semantic]);
  return null;
}

export function ModelDownloadSettings() {
  const { t } = useTranslation("settings");
  const { values, setPreference } = useUiPreferences();
  return (
    <section className="settings-card">
      <label className="settings-card__title" htmlFor="model-download-policy">
        {t("setup.policyTitle")}
      </label>
      <select
        className="app-select settings-select-input"
        id="model-download-policy"
        value={values.automatic_model_downloads}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "off" || value === "all" || value === "search" || value === "face")
            setPreference("automatic_model_downloads", value);
        }}
      >
        <option value="off">{t("setup.manualOnly")}</option>
        <option value="all">{t("setup.all")}</option>
        <option value="search">{t("setup.searchOnly")}</option>
        <option value="face">{t("setup.faceOnly")}</option>
      </select>
      <DownloadPolicyFeedback />
      <p className="settings-card__copy">{t("setup.policyInfo")}</p>
    </section>
  );
}
