import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { focusMenuEntry, moveMenuFocus, openWithArrow } from "../shared/menuKeyboard";
import { Icon } from "../shared/Icon";
import DialogFrame from "../shared/DialogFrame";
import SearchField from "../shared/SearchField";
import {
  MaintenanceLinks,
  SETTINGS_NAV_ITEMS,
  settingsIcons,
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
  filenameDirty: boolean;
  logDirty: boolean;
  onChoose: (target: SettingsTarget) => void;
}

export default function SettingsNavigation({
  active,
  section,
  current,
  sharedAvailable,
  filenameDirty,
  logDirty,
  onChoose,
}: Props) {
  const { t } = useTranslation("settings");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const indexSearch = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const lastResult = useRef<SettingsTarget>();
  const scrollTop = useRef(0);
  const index = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const groups = useSettingsTasks(sharedAvailable, query);
  const isOpen = active && open;
  const pending: SettingsTarget[] = [];
  if (filenameDirty) pending.push("dateinamen");
  if (logDirty) pending.push("daten", "settings-diagnostics");
  const pendingLabel = pending.length
    ? [
        t("draft.pending"),
        ...pending.filter((id) => id !== "daten").map((id) => t(`section.${id}`)),
      ].join(" · ")
    : undefined;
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
    <SettingsTasks
      heading={isOpen ? "h3" : "h2"}
      pending={pending}
      groups={groups}
      current={current ?? section}
      onChoose={choose}
    />
  ) : (
    <p role="status">{t("nav.empty")}</p>
  );
  const search = (compact: boolean) => (
    <SearchField
      pageSearch
      initialFocus={compact}
      inputRef={compact ? undefined : indexSearch}
      label={t("nav.find")}
      clearLabel={t("nav.clear")}
      placeholder={compact ? t("nav.placeholder") : undefined}
      value={query}
      onChange={changeQuery}
      onKeyDown={(event) => {
        chooseOnlyResult(event);
        const targets = compact ? list.current : index.current;
        if (targets?.querySelector("button:enabled"))
          openWithArrow(event, (edge) => focusMenuEntry(targets, edge));
      }}
    />
  );
  return (
    <div
      className="settings-navigation"
      onBlur={(event) => {
        // CSS replaced the focused navigation control at the compact breakpoint.
        if (!active || isOpen || event.relatedTarget || event.target.getClientRects().length)
          return;
        const next = indexSearch.current?.getClientRects().length ? indexSearch : searchButton;
        next.current?.focus({ preventScroll: true });
      }}
    >
      <div className="settings-index">
        {search(false)}
        <div
          className="settings-index__targets"
          ref={index}
          onKeyDown={(event) => moveMenuFocus(event)}
        >
          {query.trim() ? (
            <nav className="settings-index__matches" aria-label={t("nav.results")}>
              {results}
            </nav>
          ) : (
            <>
              <nav className="settings-nav" aria-label={t("nav.sections")}>
                {SETTINGS_NAV_ITEMS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="settings-nav__link"
                    data-help-anchor={id === "daten" ? "maintenance" : undefined}
                    aria-description={pending.includes(id) ? t("draft.pending") : undefined}
                    aria-current={section === id ? "location" : undefined}
                    onClick={() => onChoose(id)}
                  >
                    <Icon name={settingsIcons[id]} size={17} />
                    <span>{t(`section.${id}`)}</span>
                  </button>
                ))}
              </nav>
              <MaintenanceLinks
                heading="h2"
                sharedAvailable={sharedAvailable}
                logDirty={logDirty}
                current={current}
                onChoose={onChoose}
              />
            </>
          )}
        </div>
      </div>
      <button
        ref={searchButton}
        className="secondary-button settings-navigation__search"
        type="button"
        aria-label={t("nav.find")}
        title={t("nav.find")}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+F"
        onClick={(event) => {
          // The desktop search command uses button.click(). Start typing a new query
          // there, but resume at the previous result on a normal activation.
          if (!event.isTrusted) lastResult.current = undefined;
          event.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <Icon name="search" />
        <span>{t("nav.find")}</span>
      </button>
      <label className="settings-compact-navigation">
        <span
          className="settings-compact-navigation__caption"
          data-pending={pendingLabel ? "" : undefined}
        >
          {pendingLabel ??
            (current && section !== current ? t(`section.${current}`) : t("nav.section"))}
        </span>
        <span className="settings-compact-navigation__picker">
          <span aria-hidden="true">
            {t(`section.${section}`)}
            <Icon name="chevron" size={16} />
          </span>
          <select
            className="app-select settings-select-input"
            aria-label={t("nav.section")}
            aria-description={pendingLabel}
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
                {pending.includes(id) ? ` · ${t("draft.pending")}` : ""}
              </option>
            ))}
          </select>
        </span>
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
              returnFocusRef={indexSearch}
              onClose={() => setOpen(false)}
            >
              {search(true)}
              <div
                className="settings-task-results"
                ref={list}
                onKeyDown={(event) => moveMenuFocus(event)}
              >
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
