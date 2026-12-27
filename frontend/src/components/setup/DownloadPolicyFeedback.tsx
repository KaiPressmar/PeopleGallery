import { useTranslation } from "react-i18next";
import { useUiPreferences } from "../../hooks/useUiPreferences";

export default function DownloadPolicyFeedback() {
  const { t } = useTranslation("settings");
  const { failedKeys, retry } = useUiPreferences();
  if (!failedKeys.includes("automatic_model_downloads")) return null;
  return (
    <div className="settings-feedback settings-feedback--error">
      <p role="alert">{t("setup.policyError")}</p>
      <button className="secondary-button" type="button" onClick={retry}>
        {t("setup.retryPolicy")}
      </button>
    </div>
  );
}
