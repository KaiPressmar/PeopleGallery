import type { TripReview } from "../../utils/photoAlbums";

export function reviewedSelection(core: readonly number[], review?: TripReview) {
  const selected = new Set(core);
  for (const id of review?.included ?? []) selected.add(id);
  for (const id of review?.excluded ?? []) selected.delete(id);
  return selected;
}

// Untouched suggestions remain undecided, even when saving the rest of the draft.
export function editReview(
  review: TripReview,
  photos: readonly { id: number }[],
  include: boolean,
) {
  const included = new Set(review.included);
  const excluded = new Set(review.excluded);
  for (const { id } of photos) {
    (include ? included : excluded).add(id);
    (include ? excluded : included).delete(id);
  }
  return { ...review, included: [...included], excluded: [...excluded] };
}

export function estimateOffset(seconds: number) {
  const minutes = Math.round(Math.abs(seconds) / 60);
  return (
    (seconds < 0 ? "−" : "+") +
    Math.floor(minutes / 60) +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}
