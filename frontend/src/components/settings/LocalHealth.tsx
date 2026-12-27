import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { API_BASE, requestJson } from "../../utils/api";
import { copyTextToClipboard } from "../../utils/clipboard";
import { downloadFile } from "../../utils/fileExport";
import { Icon } from "../shared/Icon";
import "./local-health.css";

const checks = [
  ["database", "attention"],
  ["search", "attention", "repaired", "checking"],
  ["previews", "attention", "repaired"],
  ["hardware", "fallback"],
  ["analysis", "slow"],
  ["imports", "repeated"],
  ["recognition", "declined"],
] as const;

interface Health {
  library_id: string;
  checked_at: number | null;
  checks: Record<string, unknown>;
}

export default function LocalHealth({ libraryId }: { libraryId: string }) {
  const { t, i18n } = useTranslation("settings");
  const [data, setData] = useState<Health | "failed" | null>(null);
  const [feedback, setFeedback] = useState<"copied" | "copyFailed" | "saveFailed" | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;
    async function refresh() {
      try {
        const response = await requestJson<Health>(
          API_BASE + "/maintenance/local-health",
          { signal, cache: "no-store" },
          t("health.failed"),
        );
        if (!signal.aborted) {
          setData(response?.library_id === libraryId && response.checks ? response : "failed");
        }
      } catch {
        if (!signal.aborted) setData("failed");
      } finally {
        if (!signal.aborted) timer = window.setTimeout(refresh, 30000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [libraryId, t]);

  if (!data || data === "failed") {
    return (
      <p role="status" className="settings-card__copy">
        {t(data === "failed" ? "health.failed" : "health.loading")}
      </p>
    );
  }

  // Only local strings and the build version can enter the preview, clipboard or file.
  const rows = checks.map(([key, ...exceptions]) => {
    const raw = data.checks[key];
    const state = raw === "ok" ? "ok" : (exceptions.find((value) => value === raw) ?? "unknown");
    return { key, state, label: t(`health.checks.${key}`), result: t(`health.states.${state}`) };
  });
  const advice = rows.filter(
    ({ state }) => !["ok", "unknown", "checking", "repaired"].includes(state),
  );
  const has = (value: string) => rows.some(({ state }) => state === value);
  const summary = advice.length
    ? "review"
    : has("checking")
      ? "checking"
      : has("repaired")
        ? "repaired"
        : has("ok")
          ? "clear"
          : "pending";
  const report = [
    `PeopleGallery ${__APP_VERSION__}`,
    ...rows.map(({ label, result }) => `${label} — ${result}`),
  ].join("\n");
  const checkedAt = new Date(Number(data.checked_at) * 1000);

  return (
    <div className="settings-local-health">
      <strong role="status">
        <Icon
          name={
            advice.length
              ? "inspect"
              : summary === "clear" || summary === "repaired"
                ? "check"
                : "activity"
          }
          size={16}
        />
        {t(`health.summary.${summary}`)}
      </strong>
      <p className="settings-card__copy">{t("health.about")}</p>
      {advice.length > 0 && (
        <ul>
          {advice.map(({ key, label }) => (
            <li key={key}>
              <b>{label}</b> · {t(`health.advice.${key}`)}
            </li>
          ))}
        </ul>
      )}
      <details className="settings-meta settings-meta--details" onToggle={() => setFeedback(null)}>
        <summary>{t("health.preview")}</summary>
        {data.checked_at && Number.isFinite(checkedAt.getTime()) ? (
          <small>
            {t("health.checked", {
              time: checkedAt.toLocaleString(i18n.language, {
                dateStyle: "short",
                timeStyle: "short",
              }),
            })}
          </small>
        ) : null}
        <pre>{report}</pre>
        <p className="settings-card__copy">{t("health.privacy")}</p>
        <div className="settings-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              try {
                downloadFile(
                  new Blob([report], { type: "text/plain;charset=utf-8" }),
                  "peoplegallery-report.txt",
                );
                setFeedback(null);
              } catch {
                setFeedback("saveFailed");
              }
            }}
          >
            <Icon name="download" size={16} />
            {t("health.save")}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={async () => {
              try {
                await copyTextToClipboard(report);
                setFeedback("copied");
              } catch {
                setFeedback("copyFailed");
              }
            }}
          >
            <Icon name="copy" size={16} />
            {t("health.copy")}
          </button>
        </div>
        <div role="status">{feedback && t(`health.${feedback}`)}</div>
      </details>
    </div>
  );
}
