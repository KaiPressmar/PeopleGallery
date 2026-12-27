import locale from "i18next";
import type { ModelActivity } from "./useSemanticSearchStatus";

export function semanticModelProgress(activity: Extract<ModelActivity, { state: "running" }>) {
  const operation = activity.operation;
  if (operation?.phase === "connecting")
    return { text: locale.t("workspace:connectingToModelSource") };
  if (operation?.phase === "installing")
    return { text: locale.t("workspace:checkingAndInstallingModelPackage") };
  if (operation?.phase === "transferring" && operation.total_bytes > 0) {
    const received = Math.min(operation.total_bytes, Math.max(0, operation.received_bytes));
    const format = (bytes: number) =>
      (bytes / 1_000_000).toLocaleString(locale.language, { maximumFractionDigits: 1 });
    return {
      text: locale.t("workspace:downloadProgress", {
        received: format(received),
        total: format(operation.total_bytes),
      }),
      percent: (received * 100) / operation.total_bytes,
    };
  }
  return { text: locale.t("workspace:downloadingAndInstallingSearchModel") };
}
