import { useTranslation } from "react-i18next";
import { useUnsavedSettings } from "./useUnsavedSettings";
import React, { useRef, useState } from "react";

import { updateSettings, type AppSettings } from "../../utils/api";
import "./preview-cache-settings.css";

const FALLBACK_DEFAULT_MIB = 768;
const MIN_MIB = 128;
const MAX_MIB = 1_048_576;
const LARGER_PRESETS = [2048, 8192, 32768];

const PreviewCacheSettings: React.FC<{
  settings: AppSettings;
  disabled: boolean;
  onSavingChange: (saving: boolean) => void;
}> = ({ settings, disabled, onSavingChange }) => {
  const { t, i18n } = useTranslation("settings");
  const formatNumber = new Intl.NumberFormat(i18n.language);
  const standard = settings.preview_cache_limit_mib_default ?? FALLBACK_DEFAULT_MIB;
  const presets = [...new Set([standard, ...LARGER_PRESETS])];
  const initialLimit =
    settings.preview_cache_limit_mib === undefined ? standard : settings.preview_cache_limit_mib;
  const [savedLimit, setSavedLimit] = useState(initialLimit);
  const [needsRepair, setNeedsRepair] = useState(settings.preview_cache_limit_error === true);
  const [choice, setChoice] = useState(() => {
    if (initialLimit === null) return "unlimited";
    return presets.includes(initialLimit) ? String(initialLimit) : "custom";
  });
  const [customSize, setCustomSize] = useState(
    initialLimit === null ? String(standard) : String(initialLimit),
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const saveInFlight = useRef(false);

  const custom = choice === "custom";
  const unlimited = choice === "unlimited";
  const limit = unlimited ? null : Number(custom ? customSize : choice);
  const invalid =
    limit !== null && (!Number.isInteger(limit) || limit < MIN_MIB || limit > MAX_MIB);
  useUnsavedSettings(limit !== savedLimit);
  const canSave = !invalid && (needsRepair || limit !== savedLimit);
  const validationMessage = t("cache.range", {
    min: formatNumber.format(MIN_MIB),
    max: formatNumber.format(MAX_MIB),
  });

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || disabled || saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);
    onSavingChange(true);
    setFeedback(null);
    try {
      const next = await updateSettings({ preview_cache_limit_mib: limit }, settings.library_id);
      if (next.preview_cache_limit_error || next.preview_cache_limit_mib !== limit) {
        throw new Error(t("cache.unconfirmed"));
      }
      setSavedLimit(next.preview_cache_limit_mib);
      setNeedsRepair(false);
      setFeedback({ text: t("cache.saved") });
    } catch (error) {
      setFeedback({
        text: error instanceof Error ? error.message : t("cache.failed"),
        error: true,
      });
    } finally {
      saveInFlight.current = false;
      setSaving(false);
      onSavingChange(false);
    }
  };

  return (
    <section
      className="settings-card settings-preview-cache"
      aria-labelledby="preview-cache-heading"
    >
      <h4 id="preview-cache-heading" className="settings-card__title">
        {t("cache.title")}
      </h4>
      <p className="settings-card__copy">{t("cache.scope")}</p>
      {needsRepair && (
        <p className="settings-feedback settings-feedback--error" role="alert">
          {t("cache.unreadable")}
        </p>
      )}
      <form
        className="settings-preview-cache__form"
        onSubmit={(event) => void save(event)}
        noValidate
      >
        <label className="settings-field">
          <span>{t("cache.size")}</span>
          <select
            className="app-select settings-select-input"
            value={choice}
            aria-describedby="preview-cache-policy"
            disabled={saving || disabled}
            onChange={(event) => {
              setChoice(event.target.value);
              setFeedback(null);
            }}
          >
            {presets.map((preset) => (
              <option key={preset} value={preset}>
                {preset === standard
                  ? t("cache.default", { size: formatNumber.format(preset) })
                  : `${formatNumber.format(preset / 1024)} GiB`}
              </option>
            ))}
            <option value="custom">{t("cache.custom")}</option>
            <option value="unlimited">{t("cache.unlimited")}</option>
          </select>
        </label>
        {custom && (
          <label className="settings-field">
            <span>{t("cache.customSize")}</span>
            <input
              className="settings-number-input"
              type="number"
              inputMode="numeric"
              min={MIN_MIB}
              max={MAX_MIB}
              step={1}
              value={customSize}
              aria-invalid={invalid}
              aria-describedby="preview-cache-range"
              disabled={saving || disabled}
              onChange={(event) => {
                setCustomSize(event.target.value);
                setFeedback(null);
              }}
            />
          </label>
        )}
        {custom && (
          <p
            id="preview-cache-range"
            className="settings-card__copy"
            role={invalid ? "alert" : undefined}
          >
            {validationMessage}
          </p>
        )}
        <p id="preview-cache-policy" className="settings-card__copy">
          {unlimited ? t("cache.unlimitedHelp") : t("cache.limitHelp")}
        </p>
        <div className="settings-actions">
          <button
            type="submit"
            className="primary-button"
            disabled={!canSave || saving || disabled}
          >
            {t("cache.save")}
          </button>
        </div>
        {canSave && !saving && !feedback && (
          <p className="settings-card__copy">{t("cache.pending")}</p>
        )}
        {saving && (
          <p className="settings-feedback" role="status">
            {t("cache.saving")}
          </p>
        )}
        {feedback && (
          <p
            className={
              feedback.error ? "settings-feedback settings-feedback--error" : "settings-feedback"
            }
            role={feedback.error ? "alert" : "status"}
          >
            {feedback.text}
          </p>
        )}
      </form>
    </section>
  );
};

export default PreviewCacheSettings;
