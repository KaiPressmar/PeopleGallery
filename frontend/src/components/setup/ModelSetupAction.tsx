import { useTranslation } from "react-i18next";
import { showActivity } from "../import/activityNavigation";
import { useModelSetup } from "./useModelSetup";
import "./model-setup.css";

export default function ModelSetupAction() {
  const setup = useModelSetup();
  return <SearchSetupAction setup={setup} />;
}

export function SearchSetupAction({ setup }: { setup: ReturnType<typeof useModelSetup> }) {
  const { t } = useTranslation("settings");
  const { semantic, index, ready, busy, loading, error, start, retry } = setup;
  const bytes = semantic.status?.model_installed === false ? semantic.status.model_bytes : 0;
  const paused = index.status?.paused || semantic.status?.paused;
  const activity = semantic.modelActivity;
  return (
    <div className="search-setup">
      <div>
        <strong role="status">{ready ? t("setup.bothOn") : t("setup.bothTitle")}</strong>
        <p>{t("setup.bothAbout")}</p>
        <p>{t("setup.bothIndex")}</p>
        {!ready && paused && <p>{t("setup.resume")}</p>}
        {activity?.state === "running" && (
          <button
            className="settings-text-button"
            type="button"
            onClick={() => showActivity("library:semantic-model")}
          >
            {t("setup.activity")}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {!ready && (
        <div>
          {loading && error ? (
            <button type="button" className="secondary-button" onClick={retry}>
              {t("setup.retryStatus")}
            </button>
          ) : (
            <button
              type="button"
              className="primary-button"
              disabled={busy || loading}
              onClick={() => void start()}
            >
              {busy
                ? t("setup.busy")
                : loading
                  ? t("setup.check")
                  : bytes
                    ? t("setup.downloadEnable")
                    : t("setup.enableBoth")}
            </button>
          )}
          {!busy && !loading && bytes > 0 && (
            <p>{t("setup.downloadSize", { size: Math.round(bytes / 1e6) })}</p>
          )}
        </div>
      )}
    </div>
  );
}
