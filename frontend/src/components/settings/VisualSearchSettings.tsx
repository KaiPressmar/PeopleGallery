import { useTranslation } from "react-i18next";
import { useState } from "react";
import {
  clearVisualSearchIndex,
  updateVisualSearchSettings,
  visualSearchStatusLabel,
  type VisualSearchStatus,
} from "../visual-search/visualSearchApi";

import { useVisualIndexStatus } from "../visual-search/VisualIndexStatus";
import LoadingStatus from "../shared/LoadingStatus";
import { useSemanticSearchStatus } from "../visual-search/useSemanticSearchStatus";

export default function VisualSearchSettings() {
  const { t, i18n } = useTranslation("settings");
  const number = new Intl.NumberFormat(i18n.language);
  const { status, error, busy, change, refresh } = useVisualIndexStatus();
  const semantic = useSemanticSearchStatus();
  const [actionError, setActionError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const save = async (action: () => Promise<VisualSearchStatus>) => {
    setActionError("");
    try {
      if (await change(action)) setConfirmClear(false);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : t("search.saveError"));
    }
  };

  return (
    <section className="settings-card" aria-labelledby="settings-visual-search">
      <h3 id="settings-visual-search" tabIndex={-1} className="settings-card__title">
        {t("search.title")}
      </h3>
      <p className="settings-card__copy">{t("search.description")}</p>
      {status?.shared_index && <p>{t("search.sharedPause")}</p>}
      {status ? (
        <>
          <p className="settings-card__copy settings-model-status">
            {visualSearchStatusLabel(status)}
            {status.enabled &&
              status.total > 0 &&
              t("search.visualIndexed", {
                indexed: number.format(status.indexed),
                total: number.format(status.total),
              })}
          </p>
          {status.enabled && status.unavailable > 0 && (
            <p>{t("search.unavailable", { count: status.unavailable })}</p>
          )}
          <div className="settings-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={
                busy ||
                (!status.enabled && !status.model_installed && !semantic.status?.model_installed)
              }
              onClick={() =>
                void save(() => updateVisualSearchSettings({ enabled: !status.enabled }))
              }
            >
              {status.enabled ? t("search.disable") : t("search.enable")}
            </button>
            {status.enabled && (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() =>
                  void save(() => updateVisualSearchSettings({ paused: !status.paused }))
                }
              >
                {status.paused ? t("search.resume") : t("search.pause")}
              </button>
            )}
            {status.shared_index && semantic.status?.enabled ? (
              <p>{t("search.disableFirst")}</p>
            ) : (
              !confirmClear && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => setConfirmClear(true)}
                >
                  {t("search.clear")}
                </button>
              )
            )}
          </div>
          {confirmClear && (
            <>
              <p className="settings-card__copy">{t("search.clearEffect")}</p>
              <div className="settings-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => void save(() => clearVisualSearchIndex())}
                >
                  {t("search.clearConfirm")}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => setConfirmClear(false)}
                >
                  {t("restore.cancel")}
                </button>
              </div>
            </>
          )}
        </>
      ) : (
        !error && <LoadingStatus>{t("search.loading")}</LoadingStatus>
      )}
      {actionError && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {actionError}
        </p>
      )}
      {error && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {error}{" "}
          {!status && (
            <button type="button" className="secondary-button" onClick={refresh}>
              {t("setup.retry")}
            </button>
          )}
        </p>
      )}
    </section>
  );
}
