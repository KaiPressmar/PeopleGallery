import { useTranslation } from "react-i18next";
import { Cleanup } from "../setup/ModelPackageControls";
import { useVisualIndexStatus } from "./VisualIndexStatus";
import LoadingStatus from "../shared/LoadingStatus";
import { useState } from "react";
import ConfirmActionDialog from "../shared/ConfirmActionDialog";
import { showActivity } from "../import/activityNavigation";
import SemanticModelActivity from "./SemanticModelActivity";
import {
  cleanupSearchModels,
  clearSemanticSearchIndex,
  downloadSemanticSearchModel,
  updateSemanticSearch,
} from "./semanticSearchApi";
import { useSemanticSearchStatus } from "./useSemanticSearchStatus";
import { visualSearchStatusLabel } from "./visualSearchApi";
import "./visual-search.css";

export default function SemanticSearchControls({
  state,
  allowClear = false,
  combined = false,
  onLeave,
}: {
  state: ReturnType<typeof useSemanticSearchStatus>;
  allowClear?: boolean;
  combined?: boolean;
  onLeave?: () => void;
}) {
  const { t, i18n } = useTranslation("settings");
  const number = new Intl.NumberFormat(i18n.language);
  const { status, error, actionError, busy, change, retry, modelActivity } = state;
  const visual = useVisualIndexStatus(allowClear);
  const [confirmClear, setConfirmClear] = useState(false);
  const modelSize = status && number.format(Math.round(status.model_bytes / 1_000_000));
  const modelSetup = status && !combined && (
    <div className="visual-search-dialog__setup">
      <p>{t("search.firstDownload", { size: modelSize })}</p>
      <p>Google SigLIP 2 INT8 (Apache 2.0)</p>
      <div className="settings-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => void change(downloadSemanticSearchModel, "download")}
        >
          {t("search.install")}
        </button>
      </div>
    </div>
  );
  return (
    <>
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" className="secondary-button" onClick={retry}>
            {t("setup.retryStatus")}
          </button>
        </p>
      )}
      {actionError && <p role="alert">{actionError}</p>}
      <SemanticModelActivity activity={modelActivity} />
      {modelActivity?.state === "running" && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            onLeave?.();
            showActivity("library:semantic-model");
          }}
        >
          {t("setup.activity")}
        </button>
      )}
      {!status && !error && <LoadingStatus>{t("search.wait")}</LoadingStatus>}
      {status && !status.model_installed && (
        <>
          {status.model_health === "damaged" && <p role="alert">{t("search.damaged")}</p>}
          {modelSetup}
        </>
      )}
      {status?.model_installed && status.cleanup_available && (allowClear || combined) && (
        <Cleanup
          label={t("search.old")}
          description={t("search.oldHelp", {
            size: number.format(Math.ceil((status.legacy_bytes ?? 0) / 1e6)),
          })}
          busy={busy}
          remove={() => change(cleanupSearchModels)}
        />
      )}
      {status?.model_installed && !combined && (
        <>
          <p>
            {status.enabled
              ? t("search.indexed", {
                  size: modelSize,
                  indexed: number.format(status.indexed),
                  total: number.format(status.total),
                })
              : t("search.off", { size: modelSize })}
          </p>
          {status.enabled && status.unavailable > 0 && (
            <p>{t("search.unavailable", { count: status.unavailable })}</p>
          )}
          {status.enabled && <p role="status">{visualSearchStatusLabel(status)}</p>}
          <div className="settings-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void change(() => updateSemanticSearch({ enabled: !status.enabled }))}
            >
              {status.enabled ? t("search.disableContent") : t("search.enableContent")}
            </button>
            {status.enabled && (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => void change(() => updateSemanticSearch({ paused: !status.paused }))}
              >
                {status.paused ? t("search.resumeContent") : t("search.pauseContent")}
              </button>
            )}
            {status.shared_index && <p>{t("search.sharedPause")}</p>}
            {allowClear &&
              (status.shared_index && visual.status?.enabled ? (
                <p>{t("search.disableVisualFirst")}</p>
              ) : (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy || status.indexed === 0}
                  onClick={() => setConfirmClear(true)}
                >
                  {t("search.clearContent")}
                </button>
              ))}
          </div>
        </>
      )}
      {confirmClear && (
        <ConfirmActionDialog
          title={t("search.confirmContent")}
          confirmLabel={t("search.clearContent")}
          onClose={() => setConfirmClear(false)}
          onConfirm={async () => {
            if (!(await change(clearSemanticSearchIndex))) throw new Error(t("search.clearFailed"));
          }}
        >
          {t("search.clearMeaning")}
        </ConfirmActionDialog>
      )}
    </>
  );
}
