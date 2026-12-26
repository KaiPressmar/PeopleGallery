import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeContext";
import { WinterScene } from "../layout/WinterScene";
import "./holiday-look.css";

export default function HolidayLookSettings() {
  const { t } = useTranslation("settings");
  const { holidayLook, setHolidayLook, snowPaused, setSnowPaused, snowmanStage } = useTheme();
  return (
    <section className="holiday-settings" aria-labelledby="holiday-look-title">
      <WinterScene />
      <div className="holiday-settings__copy">
        <h3 id="holiday-look-title">{t("holiday.title")}</h3>
        <p aria-live="polite">
          {!holidayLook
            ? t("holiday.description")
            : [t("holiday.stage0"), t("holiday.stage1"), t("holiday.stage2"), t("holiday.stage3")][
                snowmanStage
              ]}
        </p>
        <div className="holiday-settings__actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setHolidayLook(!holidayLook)}
          >
            {holidayLook ? t("holiday.disable") : t("holiday.enable")}
          </button>
          {holidayLook && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => setSnowPaused(!snowPaused)}
            >
              {snowPaused ? t("holiday.resume") : t("holiday.pause")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
