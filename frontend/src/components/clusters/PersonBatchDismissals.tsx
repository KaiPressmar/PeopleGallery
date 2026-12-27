import i18next from "i18next";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useApiResource } from "../../hooks/useApiResource";
import { faceCropUrl } from "../../utils/api";
import { countWithLabel } from "../../utils/germanFormatting";
import {
  fetchPersonBatchDismissals,
  restorePersonBatchDismissals,
} from "../../utils/personBatchApi";

const PAGE = 48;
/** Events after which the list of declined faces may have changed. */
const CHANGING_REASONS = new Set([
  "dismiss_person_batch_suggestions",
  "restore_person_batch_dismissals",
]);

/**
 * Faces declined for this person during a batch review. The decision is permanent
 * and not in the change history, so it can be reviewed and taken back here.
 */
export default function PersonBatchDismissals({
  personId,
  personLabel,
}: {
  personId: number;
  personLabel?: string;
}) {
  const { t } = useTranslation("review");
  const [limit, setLimit] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const resource = useApiResource(
    `person-batch-dismissals:${personId}:${limit}`,
    (signal) => fetchPersonBatchDismissals(personId, { limit }, signal),
    {
      topics: ["clusters"],
      shouldReload: (_topic, event: { reason?: string } | undefined) =>
        event?.reason === "database_import" ? "reset" : CHANGING_REASONS.has(event?.reason ?? ""),
    },
  );
  const data = resource.data;
  if (!data || data.person_id !== personId || (data.total === 0 && !message)) return null;
  const person = personLabel ? t("historyQuoted", { name: personLabel }) : t("thisPerson");

  const restore = async (faceIds: number[]) => {
    if (busy || !faceIds.length) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const restored = await restorePersonBatchDismissals(personId, faceIds);
      setMessage({
        text:
          restored === 1
            ? i18next.t("review:restoredOneSuggestion", { person })
            : i18next.t("review:restoredSuggestions", {
                faces: restored.toLocaleString(i18next.language),
                person,
              }),
      });
      resource.reload();
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : t("couldNotRestoreTheFaceSuggestions"),
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="person-dismissals">
      <summary>
        {t("dismissedSuggestions")}
        {data.total > 0 && ` (${data.total.toLocaleString(i18next.language)})`}
      </summary>
      <p>{t("dismissedPersonHint", { person })}</p>
      {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
      {data.items.length > 0 && (
        <>
          <ul className="person-dismissals__list" aria-label={t("dismissedFaces")}>
            {data.items.map((item, index) => (
              <li key={item.face_id}>
                <img
                  src={faceCropUrl(item.face_id)}
                  alt=""
                  loading="lazy"
                  width={72}
                  height={72}
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  aria-label={i18next.t("review:suggestFaceAgain", { faceId: index + 1 })}
                  onClick={() => void restore([item.face_id])}
                >
                  {t("suggestAgain")}
                </button>
              </li>
            ))}
          </ul>
          <div className="person-dismissals__actions">
            {data.items.length < data.total && (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => setLimit((value) => value + PAGE)}
              >
                {t("showMoreFaceEntries", {
                  count: Math.min(PAGE, data.total - data.items.length),
                })}
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              disabled={busy || data.items.length < data.total}
              title={
                data.items.length < data.total ? t("showAllFacesFirstToClearThemAllAt") : undefined
              }
              onClick={() => void restore(data.items.map((item) => item.face_id))}
            >
              {t("all")} {countWithLabel(data.total, t("face"), t("faces"), i18next.language)}{" "}
              {t("suggestAgainLabel")}
            </button>
          </div>
        </>
      )}
    </details>
  );
}
