import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { formatInputDate, parseInputDate, resolveDateFormat } from "../../i18n/inputFormats";
import "./DateInput.css";

interface Props {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  required?: boolean;
  name?: string;
  monthOnly?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

/** Preserve ISO values for forms and native pickers regardless of the visible date order. */
export default function DateInput({
  label,
  value,
  onChange,
  required,
  name,
  monthOnly = false,
  invalid,
  describedBy,
}: Props) {
  const { t } = useTranslation("common");
  const { values } = useUiPreferences();
  const format = resolveDateFormat(values.date_input_format);
  const example = formatInputDate(monthOnly ? "2025-12" : "2025-12-31", format);
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string>();
  const [touched, setTouched] = useState(false);
  const display = draft ?? formatInputDate(value, format);
  const parsed = parseInputDate(display, format, monthOnly);
  const error = parsed === null;
  const message = t("invalidInputDate", { example });
  const nativeType = monthOnly ? "month" : "date";
  return (
    <div className="calendar-field">
      <label id={id + "-label"} htmlFor={id}>
        {label}
      </label>
      <div className="calendar-field__controls">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={example}
          title={t("inputDateExample", { example })}
          required={required}
          value={display}
          aria-invalid={invalid || (error && touched) || undefined}
          aria-describedby={error && touched ? id + "-error" : describedBy}
          ref={(node) => node?.setCustomValidity(error ? message : "")}
          onInvalid={() => setTouched(true)}
          onChange={(event) => {
            const text = event.currentTarget.value;
            setDraft(text);
            const iso = parseInputDate(text, format, monthOnly);
            if (iso !== null) onChange(iso);
          }}
          onBlur={() => {
            setTouched(true);
            if (!error) setDraft(undefined);
          }}
        />
        {name && <input type="hidden" name={name} value={parsed ?? ""} />}
        {"showPicker" in HTMLInputElement.prototype && (
          <>
            <button
              type="button"
              className="calendar-field__open"
              aria-label={t("openDatePicker")}
              aria-describedby={id + "-label"}
              onClick={() => picker.current?.showPicker()}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="16" rx="3" />
                <path d="M3 10h18M8 2v6m8-6v6" />
              </svg>
            </button>
            <input
              ref={picker}
              type={nativeType}
              tabIndex={-1}
              aria-hidden="true"
              className="calendar-field__picker"
              max={monthOnly ? "9999-12" : "9999-12-31"}
              value={value}
              onChange={(event) => {
                setDraft(undefined);
                onChange(event.currentTarget.value);
              }}
            />
          </>
        )}
      </div>
      {error && touched && (
        <span id={id + "-error"} role="alert">
          {message}
        </span>
      )}
    </div>
  );
}
