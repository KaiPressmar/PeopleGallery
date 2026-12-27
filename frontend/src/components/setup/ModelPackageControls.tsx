import { useTranslation } from "react-i18next";
import { useState } from "react";
import { showActivity } from "../import/activityNavigation";
import LoadingStatus from "../shared/LoadingStatus";
import { modelPackageActivityId, modelPackageProgress } from "./modelPackageActivity";
import type { ModelPackage } from "./useModelPackage";
import "./model-setup.css";

function PackageStatus({ model, onLeave }: { model: ModelPackage; onLeave?: () => void }) {
  const { t } = useTranslation("settings");
  const operation = model.operation;
  const progress =
    operation?.state === "running" && !model.readError
      ? modelPackageProgress(operation)
      : undefined;
  return (
    <>
      {model.error && (
        <p role="alert">
          {model.error}{" "}
          {(model.installed === undefined || model.readError) && (
            <button type="button" className="secondary-button" onClick={model.retry}>
              {t("setup.retryStatus")}
            </button>
          )}
        </p>
      )}
      {progress && (
        <>
          <LoadingStatus>{progress.label}</LoadingStatus>
          {progress.transfer && <p>{progress.transfer}</p>}
          {progress.percent !== null && (
            <progress max={100} value={progress.percent} aria-label={t("setup.transfer")} />
          )}
        </>
      )}
      {model.pending && !operation && !model.error && (
        <LoadingStatus>{t("setup.starting")}</LoadingStatus>
      )}
      {model.installed === undefined && !model.busy && !model.error && (
        <LoadingStatus>{t("setup.checking")}</LoadingStatus>
      )}
      {model.installed && !model.busy && <p role="status">{t("setup.modelInstalled")}</p>}
      {operation?.state === "running" && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            onLeave?.();
            showActivity(modelPackageActivityId(operation));
          }}
        >
          {t("setup.activity")}
        </button>
      )}
    </>
  );
}

export function Cleanup({
  label,
  description,
  busy,
  remove,
}: {
  label: string;
  description: string;
  busy: boolean;
  remove: () => Promise<boolean>;
}) {
  const { t } = useTranslation("settings");
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <div>
      <p>{description}</p>
      <div className="settings-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={async () => {
            if (await remove()) setConfirm(false);
          }}
        >
          {t("setup.remove")}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => setConfirm(false)}
        >
          {t("restore.cancel")}
        </button>
      </div>
    </div>
  ) : (
    <div>
      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={() => setConfirm(true)}
      >
        {label}
      </button>
    </div>
  );
}

export function FaceModelSetup({
  model,
  combined = false,
  onLeave,
}: {
  model: ModelPackage;
  combined?: boolean;
  onLeave?: () => void;
}) {
  const { t } = useTranslation("settings");
  const migration = model.migration;
  return (
    <>
      <PackageStatus model={model} onLeave={onLeave} />
      {model.installed !== undefined && (
        <>
          <p>{combined ? t("setup.faceModels") : t("setup.faceDetails")}</p>
          {!model.installed && !combined && (
            <div className="settings-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={model.busy || Boolean(model.readError)}
                onClick={() => void model.install()}
              >
                {t("setup.getFace")}
              </button>
              <span>
                {t("setup.downloadSize", { size: Math.round(model.downloadBytes / 1e6) })}
              </span>
            </div>
          )}
          {model.installed && migration?.required && !migration.complete && (
            <p role="status">{t("setup.pendingFaces", { count: migration.pending })}</p>
          )}
          {model.installed && migration && migration.unavailable > 0 && (
            <p role="status">{t("setup.unavailable", { count: migration.unavailable })}</p>
          )}
          {model.legacy_cleanup_available &&
            model.installed &&
            migration?.complete &&
            !migration.pending && (
              <Cleanup
                label={t("setup.oldFace")}
                description={t("setup.oldFaceHelp")}
                busy={model.busy}
                remove={model.cleanup}
              />
            )}
        </>
      )}
    </>
  );
}
