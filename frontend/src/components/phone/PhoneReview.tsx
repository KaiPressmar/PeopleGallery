import { useUiPreferences } from "../../hooks/useUiPreferences";
import { formatInputDate, resolveDateFormat } from "../../i18n/inputFormats";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { imageDisplayUrl, imageThumbnailUrl } from "../../utils/api";
import { ActionButton } from "../shared/ActionButton";
import DialogFrame from "../shared/DialogFrame";
import type { Action, Photo, PhoneProps } from "./types";

export function PhoneReview({
  initial,
  group,
  onClose,
  onAction,
  onOpen,
}: Pick<PhoneProps, "onClose" | "onAction" | "onOpen"> & { initial: Photo; group: Photo[] }) {
  const { t } = useTranslation("media");
  const { values } = useUiPreferences();
  const [photo, choose] = useState(initial);
  const [failed, setFailed] = useState<number>();
  const act = (action: Action) => onAction(photo.id, action);
  const date = photo.captured && new Date(photo.captured.slice(0, 10) + "T12:00:00Z");
  const details = [
    date && Number.isFinite(date.getTime())
      ? formatInputDate(
          date.toISOString().slice(0, 10),
          resolveDateFormat(values.date_input_format),
        )
      : "",
    ...photo.people,
    ...photo.kinds.map((k) => t(`discover.kind.${k}`)),
  ].filter(Boolean);
  return (
    <div className="discover-overlay">
      <DialogFrame
        className="discover discover--review"
        title={photo.stack_kind ? t(`discover.stack.${photo.stack_kind}`) : t("discover.details")}
        onClose={onClose}
        headerActions={
          <ActionButton variant="quiet" icon="back" onClick={onClose}>
            {t("discover.back")}
          </ActionButton>
        }
      >
        <div className="discover__scroll discover__review">
          <div>
            <img
              className="discover__preview"
              src={failed === photo.id ? imageThumbnailUrl(photo.id) : imageDisplayUrl(photo.id)}
              alt={photo.filename}
              onError={() => setFailed(photo.id)}
            />
            {group.length > 1 && (
              <div className="discover__strip">
                {group.map((p) => (
                  <button
                    type="button"
                    aria-pressed={p.id === photo.id}
                    key={p.id}
                    onClick={() => choose(p)}
                  >
                    <img src={imageThumbnailUrl(p.id)} alt={p.filename} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3>{photo.filename}</h3>
            <p>{details.join(" · ")}</p>
            {photo.dismissed && <p>{t("discover.dismissed")}</p>}
            {photo.preferred && <p>{t("discover.preferred")}</p>}
            {photo.stack === photo.id && group.length > 1 && <p>{t("discover.cover")}</p>}
            <div className="discover__actions">
              <ActionButton
                icon="suggestion"
                disabled={photo.preferred}
                onClick={() => act("prefer")}
              >
                {t("discover.prefer")}
              </ActionButton>
              <ActionButton disabled={photo.dismissed} onClick={() => act("dismiss")}>
                {t("discover.dismiss")}
              </ActionButton>
              {group.length > 1 && (
                <ActionButton onClick={() => act("split")}>{t("discover.split")}</ActionButton>
              )}
            </div>
            <h3>{t("discover.correct")}</h3>
            <div className="discover__actions">
              {(["personal", "chat", "screenshot", "document"] as const).map((kind) => (
                <ActionButton key={kind} onClick={() => act(kind)}>
                  {kind === "personal" ? t("discover.personal") : t(`discover.kind.${kind}`)}
                </ActionButton>
              ))}
            </div>
            <p>{t("discover.immediate")}</p>
            <ActionButton variant="quiet" icon="refresh" onClick={() => act("reset")}>
              {t("discover.undo")}
            </ActionButton>
          </div>
        </div>
        <footer>
          <ActionButton variant="primary" icon="photos" onClick={() => onOpen([photo.id])}>
            {t("discover.single")}
          </ActionButton>
        </footer>
      </DialogFrame>
    </div>
  );
}
