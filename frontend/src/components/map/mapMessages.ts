import type { TFunction } from "i18next";
import de from "../../i18n/map/de.json";

// Older API responses and saved navigation entries contain these German messages.
const messageKeys = [
  "reversedDates",
  "invalidDates",
  "invalidFrom",
  "invalidTo",
  "placeLoadError",
  "locationLoadError",
  "photoLocationError",
  "albumError",
  "missingAlbum",
  "timelineError",
  "photoListError",
  "moreError",
  "openError",
  "selectionError",
  "draftMissing",
  "draftNeedsPhotos",
] as const;
const knownMessages = new Map<string, (typeof messageKeys)[number]>(
  messageKeys.map((key) => [de[key], key]),
);

export function mapMessage(message: string, t: TFunction<"map">): string {
  const key = knownMessages.get(message);
  return key ? t(key) : message;
}
