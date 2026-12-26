import { useTranslation } from "react-i18next";
import type { SuggestedPhoto, TripSearchStatus } from "../../utils/photoAlbums";
import { estimateOffset } from "./tripReview";
import { ActionButton } from "../shared/ActionButton";

export function SearchCoverage({ status }: { status?: TripSearchStatus }) {
  const { t } = useTranslation("map");
  if (!status || status === "complete") return null;
  return (
    <p className="album-suggestion-details">
      {t(status === "limited" ? "albums.partial" : "albums.unavailable")}
    </p>
  );
}

export type Alternative = NonNullable<SuggestedPhoto["alternatives"]>[number];

export function TripEvidence({
  photo,
  onVisit,
}: {
  photo: SuggestedPhoto;
  onVisit?: (alternative: Alternative) => void;
}) {
  const { t, i18n } = useTranslation("map");
  const dates = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeZone: "UTC" });
  return (
    <details>
      <summary>{t("albums.why")}</summary>
      <ul>
        {photo.evidence?.map((code) => (
          <li key={code}>
            {t(`albums.evidence.${code}`, { defaultValue: t("albums.uncertain") })}
          </li>
        ))}
        {photo.clock_offset_seconds != null && (
          <li>{t("albums.offset", { value: estimateOffset(photo.clock_offset_seconds) })}</li>
        )}
      </ul>
      {photo.alternatives?.map((alternative) => {
        const from = dates.format(new Date(alternative.from_date));
        const to = dates.format(new Date(alternative.to_date));
        const label = from === to ? from : `${from} – ${to}`;
        return onVisit ? (
          <ActionButton variant="quiet" key={alternative.id} onClick={() => onVisit(alternative)}>
            {label}
          </ActionButton>
        ) : (
          <span key={alternative.id}>{label}</span>
        );
      })}
    </details>
  );
}
