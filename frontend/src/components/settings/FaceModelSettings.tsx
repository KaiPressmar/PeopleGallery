import "./settings-models.css";
import { useTranslation } from "react-i18next";
import { FaceModelSetup } from "../setup/ModelPackageControls";
import { useModelPackage } from "../setup/useModelPackage";

export default function FaceModelSettings() {
  const { t } = useTranslation("settings");
  const model = useModelPackage("face");
  return (
    <section className="settings-card" aria-labelledby="settings-face-model">
      <h3 id="settings-face-model" className="settings-card__title">
        {t("setup.face")}
      </h3>
      <FaceModelSetup model={model} />
    </section>
  );
}
