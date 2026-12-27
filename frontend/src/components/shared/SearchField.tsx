import { useTranslation } from "react-i18next";
import { useRef, type RefObject } from "react";
import { Icon } from "./Icon";
import "./SearchField.css";

interface Props {
  className?: string;
  anchor?: string;
  pageSearch?: boolean;
  clearLabel?: string;
  initialFocus?: boolean;
  maxLength?: number;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  inputClassName?: string;
  inputRef?: RefObject<HTMLInputElement>;
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  onClear?: () => void;
}

/** The parent owns the query and scope. Clearing returns focus to this input. */
export default function SearchField({
  className = "",
  anchor,
  pageSearch,
  clearLabel: customClearLabel,
  initialFocus,
  maxLength,
  onKeyDown,
  inputClassName,
  inputRef,
  label,
  placeholder = label,
  value,
  onChange,
  disabled,
  onClear,
}: Props) {
  const { t } = useTranslation("common");

  const clearLabel = customClearLabel ?? t("clear");
  const localRef = useRef<HTMLInputElement>(null);
  const field = inputRef ?? localRef;
  const clear = () => {
    if (onClear) onClear();
    else onChange("");
    field.current?.focus({ preventScroll: true });
  };
  return (
    <div
      className={`search-field ${className}`}
      data-escape-layer={value && !disabled ? "" : undefined}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          !value ||
          disabled ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        clear();
      }}
    >
      <Icon name="search" size={18} />
      <input
        ref={field}
        data-initial-focus={initialFocus || undefined}
        maxLength={maxLength}
        onKeyDown={onKeyDown}
        className={inputClassName}
        type="search"
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts={pageSearch ? "Control+F" : undefined}
        title={[label, pageSearch && t("shortcut"), value && t("escape")]
          .filter(Boolean)
          .join(" · ")}
        data-help-anchor={anchor}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {pageSearch && !value && <kbd aria-hidden="true">{t("shortcut")}</kbd>}
      {value && (
        <button
          type="button"
          className="search-field__clear"
          disabled={disabled}
          aria-label={clearLabel}
          title={clearLabel + " · Esc"}
          data-keep-popover=""
          aria-keyshortcuts="Escape"
          onClick={clear}
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
