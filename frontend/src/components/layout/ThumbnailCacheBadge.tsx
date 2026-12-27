import i18n from "i18next";
import { useTranslation } from "react-i18next";
import React, { useEffect, useState } from "react";

import { ThumbnailWarmupState, ThumbnailWarmupTask } from "../../utils/api";
import { subscribeToTopic } from "../../utils/events";

export type CacheBadge = {
  tone: "complete" | "building";
  text: string;
  title: string;
};

/** Derive the preview-cache badge state from the warmup task snapshot. */
export function buildCacheBadge(task: ThumbnailWarmupTask | null): CacheBadge | null {
  const t = i18n.getFixedT(null, "shell");
  if (!task || task.status === "stopped") {
    return null;
  }
  if (task.cache_complete) {
    return {
      tone: "complete",
      text: t("cacheStatus.ready"),
      title: t("cacheStatus.readyHint"),
    };
  }
  const percent =
    task.total_faces > 0
      ? Math.min(100, Math.round((task.cycle_scanned_faces / task.total_faces) * 100))
      : null;
  return {
    tone: "building",
    text: percent != null ? t("cacheStatus.percent", { percent }) : t("cacheStatus.running"),
    title: t("cacheStatus.runningHint"),
  };
}

/** Live preview-cache badge, e.g. for the top bar. */
const ThumbnailCacheBadge: React.FC = () => {
  useTranslation("shell");
  const [task, setTask] = useState<ThumbnailWarmupTask | null>(null);

  useEffect(() => {
    return subscribeToTopic<ThumbnailWarmupState>("thumbnail-warmup", (next) => setTask(next.task));
  }, []);

  const badge = buildCacheBadge(task);
  if (!badge) {
    return null;
  }

  return (
    <span className={`cache-badge cache-badge--${badge.tone}`} title={badge.title}>
      <span className="cache-badge__dot" aria-hidden="true" />
      <span>{badge.text}</span>
    </span>
  );
};

export default ThumbnailCacheBadge;
