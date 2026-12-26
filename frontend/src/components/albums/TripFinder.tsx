import { useTranslation } from "react-i18next";
import { useApiResource } from "../../hooks/useApiResource";
import {
  findTripSuggestions,
  snapshotAlbumPhotos,
  type AlbumPhotos,
  type AlbumSuggestion,
  type PhotoAlbum,
} from "../../utils/photoAlbums";
import { ActionButton } from "../shared/ActionButton";
import { describeSuggestion } from "./AlbumSuggestions";
import { SearchCoverage } from "./TripEvidence";

export interface FoundTrip {
  suggestion: AlbumSuggestion;
  year: number;
  expectedLibrary: string;
  sourceIds: readonly number[];
}

export default function TripFinder({
  photos,
  albums,
  onReview,
  onChoose,
  disabled,
}: {
  photos: AlbumPhotos;
  albums: readonly PhotoAlbum[];
  onReview: (trip: FoundTrip) => void;
  onChoose: (id: string) => void;
  disabled: boolean;
}) {
  const { t, i18n } = useTranslation("map");
  const { data, loading, error, reload } = useApiResource("find-trips", async (signal) => {
    const snapshot = photos.expected_library_id
      ? { image_ids: photos.image_ids, expected_library_id: photos.expected_library_id }
      : await snapshotAlbumPhotos({ image_ids: [...photos.image_ids] }, signal);
    const result = await findTripSuggestions(snapshot, signal);
    return {
      ...result,
      sourceIds: snapshot.image_ids,
      expectedLibrary: snapshot.expected_library_id,
    };
  });
  if (loading) return <p role="status">{t("albums.finding")}</p>;
  if (error || !data)
    return (
      <p role="alert">
        {t("albums.findError")}{" "}
        <ActionButton disabled={disabled} onClick={reload}>
          {t("albums.retry")}
        </ActionButton>
      </p>
    );
  return (
    <div className="trip-finder">
      <SearchCoverage status={data.search_status} />
      {!data.suggestions.length && <p role="status">{t("albums.noMatches")}</p>}
      {data.suggestions.map((item) => {
        const album = albums.find((album) => album.suggestion_id === item.id);
        const suggestion = {
          ...item,
          title: describeSuggestion(item, undefined, i18n.language).title,
        };
        return (
          <ActionButton
            key={item.id}
            disabled={disabled}
            onClick={() =>
              album
                ? onChoose(album.id)
                : onReview({
                    suggestion,
                    year: item.year,
                    expectedLibrary: data.expectedLibrary,
                    sourceIds: data.sourceIds,
                  })
            }
          >
            {album
              ? t("albums.alreadySaved", { name: album.name })
              : t("albums.review", { title: suggestion.title })}
          </ActionButton>
        );
      })}
    </div>
  );
}
