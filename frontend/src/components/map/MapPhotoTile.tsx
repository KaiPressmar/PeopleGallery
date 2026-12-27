import { useTranslation } from "react-i18next";
import { useId, useState, type MouseEventHandler } from "react";
import { imageThumbnailUrl, type MapImage } from "../../utils/api";
import FavoriteToggle from "../shared/FavoriteToggle";

export default function MapPhotoTile({
  image,
  position,
  inferred,
  onOpen,
  selection,
}: {
  image: MapImage;
  position?: number;
  inferred?: boolean;
  onOpen: MouseEventHandler<HTMLButtonElement>;
  selection?: { checked: boolean; toggle: () => void };
}) {
  const { t } = useTranslation("map");
  const note = useId();
  const previewNote = `${note}-preview`;
  const filename = image.filename || t("photoLabel");
  const source = imageThumbnailUrl(image);
  const [failedSource, setFailedSource] = useState("");
  const broken = failedSource === source;
  const descriptions = [inferred === undefined ? "" : note, broken ? previewNote : ""]
    .filter(Boolean)
    .join(" ");
  const content = (
    <>
      <span className="gps-page__photo-image">
        {broken ? (
          <span id={previewNote} className="gps-page__photo-preview-error">
            {t("previewUnavailable")}
          </span>
        ) : (
          <img
            src={source}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedSource(source)}
          />
        )}
        <span className="gps-page__photo-name" title={filename}>
          {filename}
        </span>
      </span>
      {inferred !== undefined && (
        <small id={note} className="gps-page__photo-source">
          {inferred ? t("inferredLocation") : t("savedLocation")}
        </small>
      )}
    </>
  );
  return (
    <div className="gps-page__photo-tile" data-image-id={image.id}>
      {selection ? (
        <label className="gps-page__photo gps-page__photo--selectable">
          {content}
          <input
            type="checkbox"
            checked={selection.checked}
            aria-label={t("selectImage", { filename })}
            aria-describedby={descriptions || undefined}
            onChange={selection.toggle}
          />
        </label>
      ) : (
        <>
          <button
            type="button"
            className="gps-page__photo"
            data-gallery-index={position}
            aria-label={t("openImage", { filename })}
            aria-describedby={descriptions || undefined}
            onClick={onOpen}
          >
            {content}
          </button>
          <div className="gps-page__photo-favorite">
            <FavoriteToggle
              imageId={image.id}
              loaded={image.is_favorite}
              filename={filename}
              variant="overlay"
            />
          </div>
        </>
      )}
    </div>
  );
}
