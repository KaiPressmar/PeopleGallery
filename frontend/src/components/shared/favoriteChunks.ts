import locale from "i18next";
import { updateFavorites } from "../../utils/favorites";
import { getVerifiedWorkspaceLibraryId } from "../../utils/events";
import { countWithLabel } from "../../utils/germanFormatting";

/** The backend accepts at most this many photos per favorites request. */
export const FAVORITES_REQUEST_LIMIT = 10_000;

/** Mark or unmark any number of photos, sending requests of at most 10 000 photos in sequence. */
export async function updateFavoritesChunked(imageIds: number[], favorite: boolean) {
  const ids = [...new Set(imageIds)];
  const libraryId = getVerifiedWorkspaceLibraryId();
  if (!libraryId) {
    return {
      confirmed: 0,
      unsent: ids,
      error: new Error(locale.t("workspace:theLibraryIsStillBeingCheckedTry")),
    };
  }
  let confirmed = 0;
  for (let start = 0; start < ids.length; start += FAVORITES_REQUEST_LIMIT) {
    if (getVerifiedWorkspaceLibraryId() !== libraryId)
      return { confirmed, unsent: [], changedLibrary: true };
    const end = start + FAVORITES_REQUEST_LIMIT;
    try {
      confirmed += (await updateFavorites(ids.slice(start, end), favorite, libraryId)).length;
    } catch (error) {
      if (getVerifiedWorkspaceLibraryId() !== libraryId)
        return { confirmed, unsent: [], changedLibrary: true };
      return { confirmed, unsent: ids.slice(end), error };
    }
  }
  return { confirmed, unsent: [], changedLibrary: getVerifiedWorkspaceLibraryId() !== libraryId };
}

export function favoriteResultMessage(
  result: Awaited<ReturnType<typeof updateFavoritesChunked>>,
  total: number,
) {
  const unconfirmed = total - result.confirmed - result.unsent.length;
  const detail = result.error instanceof Error ? ` ${result.error.message}` : "";
  const remaining = result.unsent.length
    ? ` ${countWithLabel(result.unsent.length, locale.t("workspace:photoPending"), locale.t("workspace:photosPending"))}.`
    : "";
  return `${countWithLabel(result.confirmed, locale.t("workspace:photoConfirmed"), locale.t("workspace:photosConfirmed"))}. ${countWithLabel(
    unconfirmed,
    locale.t("workspace:photoNotConfirmed"),
    locale.t("workspace:photosNotConfirmed"),
  )}.${remaining}${detail}`;
}
