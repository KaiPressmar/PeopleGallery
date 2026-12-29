import { useTranslation } from "react-i18next";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import {
  inputDateHint,
  resolveDateFormat,
  systemLocale,
  type DatePreference,
  type DecimalPreference,
} from "../../i18n/inputFormats";

export default function InputFormats() {
  const { t } = useTranslation("common");
  const { values, setPreference, failedKeys, retry } = useUiPreferences();
  const systemDecimal = new Intl.NumberFormat(systemLocale(), { useGrouping: false }).format(12.5);
  return (
    <div className="language-picker input-formats">
      <label>
        {t("dateFormat")}
        <select
          value={values.date_input_format}
          onChange={(event) =>
            setPreference("date_input_format", event.currentTarget.value as DatePreference)
          }
        >
          <option value="system">
            {t("system")} · {inputDateHint(resolveDateFormat("system"))}
          </option>
          {(["dmy", "mdy", "iso"] as const).map((format) => (
            <option key={format} value={format}>
              {inputDateHint(format)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("decimalSeparator")}
        <select
          value={values.decimal_separator}
          onChange={(event) =>
            setPreference("decimal_separator", event.currentTarget.value as DecimalPreference)
          }
        >
          <option value="system">
            {t("system")} · {systemDecimal}
          </option>
          <option value="comma">{t("comma")} · 12,5</option>
          <option value="point">{t("decimalPoint")} · 12.5</option>
        </select>
      </label>
      <small>{t("formatsHint")}</small>
      {(failedKeys.includes("date_input_format") || failedKeys.includes("decimal_separator")) && (
        <div role="alert">
          {t("formatSaveFailed")}{" "}
          <button type="button" onClick={retry}>
            {t("retry")}
          </button>
        </div>
      )}
    </div>
  );
}
