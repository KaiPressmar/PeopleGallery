import { useState } from "react";
import { useTranslation } from "react-i18next";
import { chooseLanguage, isDesktop, selectedLanguage } from "./init";
import { preference, type Preference } from "./locale";
import "./language.css";

export function LanguagePicker() {
  const { t } = useTranslation("common");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function change(value: Preference) {
    if (saving) return;
    setSaving(true);
    setFailed(!(await chooseLanguage(value)));
    setSaving(false);
  }
  return (
    <div className="language-picker">
      <label>
        {t("language")}
        <select
          value={selectedLanguage()}
          aria-disabled={saving}
          onChange={(event) => void change(preference(event.currentTarget.value))}
        >
          <option value="system">{t("system")}</option>
          <option value="de" lang="de">
            Deutsch
          </option>
          <option value="en" lang="en">
            English
          </option>
        </select>
      </label>
      {isDesktop() && <small>{t("restart")}</small>}
      {failed && (
        <div role="alert">
          {t("saveFailed")}{" "}
          <button type="button" disabled={saving} onClick={() => void change(selectedLanguage())}>
            {t("retry")}
          </button>
        </div>
      )}
    </div>
  );
}
