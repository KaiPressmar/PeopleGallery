import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApiResource } from "../../hooks/useApiResource";
import { API_BASE, requestJson } from "../../utils/api";
import { ActionButton } from "../shared/ActionButton";

interface Status {
  library_id: string;
  ready: number;
  unavailable: number;
  total: number;
  paused: boolean;
  pending: number;
}

export function DiscoveryProgress({ refresh, blocked }: { refresh: () => void; blocked: boolean }) {
  const { t, i18n } = useTranslation("media");
  const { data, error, loading, reload } = useApiResource("discovery-status", (signal) =>
    requestJson<Status>(API_BASE + "/discovery/status", { signal, cache: "no-store" }, ""),
  );
  const [changing, setChanging] = useState(false);
  const [failed, setFailed] = useState(false);
  const wasRunning = useRef(false);
  const [finished, setFinished] = useState(false);
  const running = Boolean(data?.pending && !data.paused);
  useEffect(() => {
    if (loading || changing || error || !data) return;
    if (data.pending > 0) {
      wasRunning.current = true;
      setFinished(false);
    } else if (wasRunning.current) {
      wasRunning.current = false;
      setFinished(true);
    }
    const timer = window.setTimeout(reload, running ? 4000 : 20000);
    return () => window.clearTimeout(timer);
  }, [changing, loading, error, data, reload, running]);

  async function toggle(status: Status) {
    if (changing || loading) return;
    setChanging(true);
    setFailed(false);
    try {
      await requestJson<Status>(
        API_BASE + "/discovery/pause",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ library_id: status.library_id, paused: !status.paused }),
        },
        "",
      );
      reload();
    } catch {
      setFailed(true);
    } finally {
      setChanging(false);
    }
  }
  if (error)
    return (
      <span role="alert">
        {t("discover.progressError")}{" "}
        <ActionButton variant="quiet" onClick={reload}>
          {t("discover.retry")}
        </ActionButton>
      </span>
    );
  if (!data || (!data.total && !data.paused)) return null;
  const format = new Intl.NumberFormat(i18n.language);
  return (
    <div className="discover__analysis">
      <span>
        <span role="status">
          {t(
            data.paused
              ? "discover.paused"
              : data.pending
                ? "discover.analyzing"
                : "discover.analyzed",
          )}
        </span>
        {" · "}
        {format.format(data.ready)} / {format.format(data.total)}
        {data.unavailable > 0 && (
          <> · {t("discover.unavailable", { amount: format.format(data.unavailable) })}</>
        )}
      </span>
      <ActionButton
        variant="quiet"
        aria-disabled={changing || loading}
        onClick={() => void toggle(data)}
      >
        {t(data.paused ? "discover.resume" : "discover.pause")}
      </ActionButton>
      {finished && (
        <ActionButton
          variant="quiet"
          icon="refresh"
          disabled={blocked}
          onClick={() => {
            setFinished(false);
            refresh();
          }}
        >
          {t("discover.update")}
        </ActionButton>
      )}
      {failed && <span role="alert">{t("discover.changeFailed")}</span>}
    </div>
  );
}
