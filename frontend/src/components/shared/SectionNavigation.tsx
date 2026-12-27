import { useTranslation } from "react-i18next";
import { focusMenuEntry, moveMenuFocus, openWithArrow, type MenuEntry } from "./menuKeyboard";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { formatCount } from "../../utils/germanFormatting";
import { useBoundedPanel } from "../layout/useBoundedPanel";
import { Icon, type IconName } from "./Icon";
import "./SectionNavigation.css";

interface Section<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  count?: number | null | "–";
  countLabel?: string;
  anchor?: string;
  href?: string;
  onIntent?: () => void;
}

/** The active section stays visible when the complete row no longer fits. */
export function SectionNavigation<T extends string>({
  label: navLabel,
  switchLabel,
  current,
  options,
  threshold,
  className = "",
  onChange,
}: {
  label: string;
  switchLabel: string;
  current: T;
  options: readonly Section<T>[];
  threshold: number;
  className?: string;
  onChange: (value: T) => void;
}) {
  const { t: copy } = useTranslation("workspace");

  const { t } = useTranslation("common");

  const selected = options.find((option) => option.value === current);
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const entry = useRef<MenuEntry>("first");
  const resizeFocus = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  useBoundedPanel(open, trigger, panel);
  useLayoutEffect(() => {
    const element = nav.current;
    if (!element) return;
    const update = () => {
      if (!element.clientWidth) return;
      const nextCompact = element.clientWidth < threshold;
      if (nextCompact === compact) return;
      const focused = document.activeElement;
      resizeFocus.current =
        focused instanceof HTMLElement && element.contains(focused)
          ? (focused.dataset.sectionDestination ?? current)
          : null;
      setOpen(false);
      setCompact(nextCompact);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, [compact, current, threshold]);

  useLayoutEffect(() => {
    const destination = resizeFocus.current;
    resizeFocus.current = null;
    if (destination === null || document.activeElement !== document.body) return;
    const control = compact
      ? trigger.current
      : (nav.current?.querySelector<HTMLElement>(
          `[data-section-destination="${CSS.escape(destination)}"]`,
        ) ?? nav.current?.querySelector<HTMLElement>('[aria-current="page"]'));
    control?.focus({ preventScroll: true });
  }, [compact]);

  useEffect(() => setOpen(false), [current]);
  useLayoutEffect(() => {
    if (open) focusMenuEntry(panel.current, entry.current);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  const label = ({ label: title, icon, count, countLabel }: Section<T>) => {
    return (
      <>
        {icon && <Icon name={icon} size={17} />}
        {title}
        {count === null ? (
          <>
            {" "}
            <b aria-hidden="true">…</b>
            <span className="section-nav__busy">{t("busy")}</span>
          </>
        ) : (
          count !== undefined && (
            <>
              {" "}
              <b title={countLabel}>{typeof count === "number" ? formatCount(count) : count}</b>
            </>
          )
        )}
      </>
    );
  };
  const item = (option: Section<T>) => {
    const target = option.value;
    const active = current === target ? "page" : undefined;
    return option.href ? (
      <a
        key={target}
        data-section-destination={target}
        aria-current={active}
        href={option.href}
        onClick={close}
      >
        {label(option)}
      </a>
    ) : (
      <button
        key={target}
        type="button"
        data-section-destination={target}
        aria-current={active}
        aria-description={option.count != null ? option.countLabel : undefined}
        aria-busy={option.count === null || undefined}
        data-help-anchor={option.anchor}
        onPointerEnter={option.onIntent}
        onFocus={option.onIntent}
        onClick={() => {
          close();
          if (!active) onChange(target);
        }}
      >
        {label(option)}
      </button>
    );
  };

  return (
    <nav
      ref={nav}
      className={`section-nav ${className}`}
      aria-label={navLabel}
      aria-description={compact ? t("narrowNavigation") : t("wideNavigation")}
      data-escape-layer={open ? "" : undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!compact) return moveMenuFocus(event, true);
        if (
          event.key !== "Escape" ||
          !open ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
    >
      {compact ? (
        <>
          <button
            ref={trigger}
            type="button"
            data-section-switch=""
            title={switchLabel + copy("openEscClose")}
            aria-keyshortcuts="ArrowDown ArrowUp"
            onKeyDown={(event) =>
              openWithArrow(event, (edge) => {
                entry.current = edge;
                if (open) focusMenuEntry(panel.current, edge);
                else setOpen(true);
              })
            }
            aria-current="page"
            data-help-anchor={selected?.anchor}
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            aria-description={selected?.count != null ? selected.countLabel : undefined}
            aria-busy={selected?.count === null || undefined}
            onClick={() => {
              entry.current = "first";
              setOpen(!open);
            }}
          >
            {selected && label(selected)}
            <Icon name="chevron" size={16} />
          </button>
          {open && (
            <div
              ref={panel}
              id={panelId}
              className="section-nav__secondary"
              onKeyDown={(event) => moveMenuFocus(event)}
            >
              {options.filter((option) => option.value !== current).map(item)}
            </div>
          )}
        </>
      ) : (
        <div className="section-nav__track">{options.map(item)}</div>
      )}
    </nav>
  );
}
