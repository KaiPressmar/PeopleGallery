import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { API_BASE, requestJson } from "../../utils/api";
import { navigationHash } from "../../utils/navigation";
import { Icon } from "../shared/Icon";
import "./recognition-quality.css";

interface Quality {
  library_id: string;
  assessment: null | {
    sampled_people: number;
    sampled_faces: number;
    checked_at: number;
    outcome: "insufficient" | "kept" | "applied";
  };
  people: { id: number; name: string }[];
}

export default function RecognitionQuality({
  libraryId,
  active,
}: {
  libraryId?: string;
  active: boolean;
}) {
  const { t, i18n } = useTranslation("settings");
  const [open, setOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<Quality | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active || !open) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const refresh = async () => {
      try {
        const result = await requestJson<Quality>(
          API_BASE + "/settings/recognition-quality",
          { signal: controller.signal, cache: "no-store" },
          t("quality.failed"),
        );
        if (controller.signal.aborted) return;
        if (libraryId && result.library_id !== libraryId) throw new Error("Library changed");
        setData(result);
        setFailed(false);
        timer = window.setTimeout(refresh, 35000);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [active, open, libraryId, retry, t]);
  const check = data?.assessment;
  const format = new Intl.NumberFormat(i18n.language);
  return (
    <details
      className="settings-clustering-details recognition-quality"
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
        if (!event.currentTarget.open) {
          setFailed(false);
          setData(null);
        }
      }}
    >
      <summary>{t("quality.title")}</summary>
      {open && (
        <div className="recognition-quality__content">
          {failed ? (
            <div role="alert">
              {t("quality.failed")}{" "}
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setFailed(false);
                  setRetry((v) => v + 1);
                }}
              >
                {t("quality.retry")}
              </button>
            </div>
          ) : !data ? (
            <span role="status">{t("quality.loading")}</span>
          ) : (
            <>
              <strong>{t(check ? `quality.${check.outcome}` : "quality.waiting")}</strong>
              {(!check || check.outcome === "insufficient") && <p>{t("quality.advice")}</p>}
              {check && (
                <small>
                  {t("quality.checked", {
                    date: new Intl.DateTimeFormat(i18n.language, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(check.checked_at * 1000),
                  })}
                  {check.sampled_people > 1 &&
                    " · " +
                      t("quality.sample", {
                        faces: format.format(check.sampled_faces),
                        people: format.format(check.sampled_people),
                      })}
                </small>
              )}
              {data.people.length > 0 && (
                <>
                  <p>{t("quality.examples")}</p>
                  <ul>
                    {data.people.map((person) => (
                      <li key={person.id}>
                        <a href={navigationHash({ page: "review", personId: person.id })}>
                          <Icon name="people" size={16} />
                          {person.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      )}
    </details>
  );
}
