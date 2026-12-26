import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Icon } from "../shared/Icon";
import DialogFrame from "../shared/DialogFrame";
import SearchField from "../shared/SearchField";
import {
  MaintenanceLinks,
  SETTINGS_NAV_ITEMS,
  SettingsTasks,
  useSettingsTasks,
  type SettingsTarget,
} from "./SettingsTasks";
import type { SettingsSection } from "../../utils/navigation";

interface Props {
  active: boolean;
  section: SettingsSection;
  current?: SettingsTarget;
  sharedAvailable: boolean;
  onChoose: (target: SettingsTarget) => void;
}

export default function SettingsNavigation({
  active,
  section,
  current,
  sharedAvailable,
  onChoose,
}: Props) {
  const { t } = useTranslation("settings");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const lastResult = useRef<SettingsTarget>();
  const scrollTop = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const groups = useSettingsTasks(sharedAvailable, query);
  const isOpen = active && open;
  useLayoutEffect(() => {
    if (!isOpen || !list.current) return;
    list.current.scrollTop = scrollTop.current;
    const target = lastResult.current;
    if (target) {
      // Let the modal establish focus before restoring the selected result.
      const frame = requestAnimationFrame(() =>
        list.current
          ?.querySelector<HTMLButtonElement>(`[data-settings-target="${target}"]`)
          ?.focus({ preventScroll: true }),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [isOpen]);
  const choose = (target: SettingsTarget) => {
    if (isOpen) {
      lastResult.current = target;
      scrollTop.current = list.current?.scrollTop ?? 0;
      setOpen(false);
    }
    requestAnimationFrame(() => onChoose(target));
  };
  const changeQuery = (text: string) => {
    lastResult.current = undefined;
    scrollTop.current = 0;
    setQuery(text);
  };
  const chooseOnlyResult = (event: React.KeyboardEvent) => {
    if (
      event.key !== "Enter" ||
      !(event.target instanceof HTMLInputElement) ||
      event.nativeEvent.isComposing ||
      !query.trim() ||
      groups.length !== 1 ||
      groups[0].tasks.length !== 1
    )
      return;
    event.preventDefault();
    choose(groups[0].tasks[0].section);
  };
  const results = groups.length ? (
    <SettingsTasks groups={groups} current={current ?? section} onChoose={choose} />
  ) : (
    <p role="status">{t("nav.empty")}</p>
  );
  const search = (compact: boolean) => (
    <SearchField
      pageSearch
      initialFocus={compact}
      label={t("nav.find")}
      clearLabel={t("nav.clear")}
      placeholder={compact ? t("nav.placeholder") : undefined}
      value={query}
      onChange={changeQuery}
      onKeyDown={chooseOnlyResult}
    />
  );
  return (
    <div className="settings-navigation">
      <div className="settings-index">
        {search(false)}
        {query.trim() ? (
          <nav className="settings-index__targets" aria-label={t("nav.results")}>
            {results}
          </nav>
        ) : (
          <div className="settings-index__targets">
            <nav className="settings-nav" aria-label={t("nav.sections")}>
              {SETTINGS_NAV_ITEMS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="settings-nav__link"
                  data-help-anchor={id === "daten" ? "maintenance" : undefined}
                  aria-current={section === id ? "location" : undefined}
                  onClick={() => onChoose(id)}
                >
                  {t(`section.${id}`)}
                  {id === "erkennung" && (
                    <span className="settings-advanced-tag">{t("nav.advanced")}</span>
                  )}
                </button>
              ))}
            </nav>
            <MaintenanceLinks
              sharedAvailable={sharedAvailable}
              current={current}
              onChoose={onChoose}
            />
          </div>
        )}
      </div>
      <button
        className="secondary-button settings-navigation__search"
        type="button"
        aria-label={t("nav.find")}
        title={t("nav.find")}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="search" />
        <span>{t("nav.find")}</span>
      </button>
      <label className="settings-compact-navigation">
        <span>
          {t("nav.section")}
          {current && section !== current && <> · {t(`section.${current}`)}</>}
        </span>
        <select
          className="app-select settings-select-input"
          aria-label={t("nav.section")}
          data-help-anchor="maintenance"
          value={section}
          onChange={(event) => {
            const match = SETTINGS_NAV_ITEMS.find((id) => id === event.target.value);
            if (match) onChoose(match);
          }}
        >
          {SETTINGS_NAV_ITEMS.map((id) => (
            <option key={id} value={id}>
              {t(`section.${id}`)}
            </option>
          ))}
        </select>
      </label>
      {isOpen &&
        createPortal(
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <DialogFrame
              title={t("nav.find")}
              className="settings-task-search"
              onClose={() => setOpen(false)}
            >
              {search(true)}
              <div className="settings-task-results" ref={list}>
                {results}
              </div>
              <footer>
                <button className="secondary-button" type="button" onClick={() => setOpen(false)}>
                  {t("nav.close")}
                </button>
              </footer>
            </DialogFrame>
          </div>,
          document.body,
        )}
    </div>
  );
}
