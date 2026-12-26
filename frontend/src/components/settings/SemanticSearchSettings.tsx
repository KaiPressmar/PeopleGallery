import { useTranslation } from "react-i18next";
import SemanticSearchControls from "../visual-search/SemanticSearchControls";
import { useSemanticSearchStatus } from "../visual-search/useSemanticSearchStatus";

export default function SemanticSearchSettings() {
  const { t } = useTranslation("settings");
  const state = useSemanticSearchStatus();
  return (
    <section className="settings-card" aria-labelledby="settings-inhaltssuche">
      <h3 id="settings-inhaltssuche" tabIndex={-1} className="settings-card__title">
        {t("setup.content")}
      </h3>
      <SemanticSearchControls state={state} allowClear />
    </section>
  );
}
