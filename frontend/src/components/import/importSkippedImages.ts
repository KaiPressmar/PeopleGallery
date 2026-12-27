import i18next from "i18next";
import type { ImportJob } from "../../utils/api";

export function importSkippedImages(job: ImportJob): string {
  const counts = job.issue_counts;
  if (counts && Object.values(counts).some((count) => count > 0)) {
    const folders = counts.directory_unavailable ?? 0;
    const unavailable = counts.image_unavailable ?? 0;
    const unreadable = (counts.image_unreadable ?? 0) + (counts.analysis_interrupted ?? 0);
    const other = (counts.image_changed ?? 0) + (counts.image_failed ?? 0);
    return [
      folders > 0 && i18next.t("tasks:foldersOffline", { count: folders }),
      unavailable > 0 && i18next.t("tasks:filesOffline", { count: unavailable }),
      unreadable > 0 && i18next.t("tasks:filesUnreadable", { count: unreadable }),
      other > 0 && i18next.t("tasks:moreSkipped", { count: other }),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const unavailable = job.unavailable_images ?? 0;
  const unreadable = job.unreadable_images ?? 0;
  const details = [];
  if (unavailable > 0) details.push(i18next.t("tasks:filesOffline", { count: unavailable }));
  if (unreadable > 0) details.push(i18next.t("tasks:unreadableAsPhotos", { count: unreadable }));
  return details.join(" · ");
}
