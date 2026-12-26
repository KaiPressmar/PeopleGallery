import locale from "i18next";
import { useTranslation } from "react-i18next";
import { useId, useState } from "react";
import { ModeSwitch } from "../shared/ModeSwitch";

const modes = [
  {
    value: "day",
    get label() {
      return locale.t("workspace:day");
    },
  },
  {
    value: "range",
    get label() {
      return locale.t("workspace:fromTo");
    },
  },
  {
    value: "month",
    get label() {
      return locale.t("workspace:month");
    },
  },
] as const;
type Mode = (typeof modes)[number]["value"];

/** Capture dates are inclusive ISO days. A timeline jump uses the file date instead. */
function monthEnd(value: string) {
  const [year, month] = value.split("-").map(Number);
  const last = new Date(0);
  last.setUTCFullYear(year, month, 0);
  return `${value}-${last.getUTCDate()}`;
}

export default function PhotoDateFilter({
  from,
  to,
  onApply,
}: {
  from?: string;
  to?: string;
  onApply: (from?: string, to?: string) => void;
}) {
  const { t: copy } = useTranslation("workspace");

  const errorId = useId();
  const initialMode: Mode =
    from && from === to
      ? "day"
      : from?.endsWith("-01") && to === monthEnd(from.slice(0, 7))
        ? "month"
        : "range";
  const [mode, setMode] = useState<Mode>(initialMode);
  const [start, setStart] = useState(from ?? "");
  const [end, setEnd] = useState(to ?? "");
  const [month, setMonth] = useState((from ?? to ?? "").slice(0, 7));
  const [rangeError, setRangeError] = useState(false);
  // A saved filter or history jump can replace the range. Keep the form mounted
  // so applying a date never drops keyboard focus outside the panel.
  const key = `${from}/${to}`;
  const [applied, setApplied] = useState(key);
  if (applied !== key) {
    setApplied(key);
    setStart(from ?? "");
    setEnd(to ?? "");
    setMonth((from ?? to ?? "").slice(0, 7));
    setMode(initialMode);
    setRangeError(false);
  }
  return (
    <section className="library-date-filter" data-help-anchor="photo-dates">
      <header>
        <h3 className="filter-bar__row-label">{copy("dateRange")}</h3>
        <ModeSwitch
          label={copy("dateTaken")}
          options={modes}
          value={mode}
          onChange={(next) => {
            if (next === "month" && start) setMonth(start.slice(0, 7));
            setMode(next);
            setRangeError(false);
          }}
        />
      </header>
      <form
        className="library-date-filter__form"
        onChange={() => setRangeError(false)}
        onSubmit={(event) => {
          event.preventDefault();
          if (mode === "month") {
            if (month) onApply(`${month}-01`, monthEnd(month));
          } else if (mode === "day") {
            if (start) onApply(start, start);
          } else if (start && end && start > end) {
            setRangeError(true);
          } else {
            onApply(start || undefined, end || undefined);
          }
        }}
      >
        {mode === "month" ? (
          <label>
            {copy("monthTaken")}
            <input
              type="month"
              required
              pattern="[0-9]{4}-(0[1-9]|1[0-2])"
              placeholder={copy("yyyyMM")}
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </label>
        ) : (
          <label>
            {mode === "day" ? copy("takenOn") : copy("takenFrom")}
            <input
              type="date"
              name="from"
              required={mode === "day"}
              value={start}
              onChange={(event) => setStart(event.target.value)}
              aria-invalid={rangeError || undefined}
              aria-describedby={rangeError ? errorId : undefined}
            />
          </label>
        )}
        {mode === "range" && (
          <label>
            {copy("takenUntil")}
            <input
              type="date"
              name="to"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              aria-invalid={rangeError || undefined}
              aria-describedby={rangeError ? errorId : undefined}
            />
          </label>
        )}
        <button type="submit" className="secondary-button">
          {mode === "day"
            ? copy("showDay")
            : mode === "month"
              ? copy("showMonth")
              : copy("applyDateRange")}
        </button>
        {rangeError && (
          <p role="alert" id={errorId}>
            {copy("theEndDateMustBeOnOr")}
          </p>
        )}
      </form>
    </section>
  );
}
