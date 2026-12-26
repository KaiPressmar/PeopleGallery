import i18n from "i18next";
import { useTranslation } from "react-i18next";
import type { BackgroundTaskView } from "../import/activityTaskView";
import { navigationHash } from "../../utils/navigation";
import {
  type ModelKind,
  type ModelOperation,
  type ModelPackage,
  useModelPackage,
} from "./useModelPackage";

const title = {
  face: "packageStatus.face",
  visual: "packageStatus.visual",
} as const;
const runningLabels = {
  preparing: "packageStatus.preparing",
  connecting: "packageStatus.connecting",
  downloading: "packageStatus.downloading",
  verifying: "packageStatus.verifying",
  installing: "packageStatus.installing",
} as const;
const t = i18n.getFixedT(null, "settings");

export const modelPackageActivityId = (operation: ModelOperation) =>
  `model-package:${operation.id}`;

export function modelPackageProgress(operation: Extract<ModelOperation, { state: "running" }>) {
  const label = t(runningLabels[operation.phase] ?? "packageStatus.settingUp");
  const { received_bytes: received, total_bytes: total } = operation;
  if (operation.phase !== "downloading" || received == null || received < 0) {
    return { label, transfer: undefined, percent: null };
  }
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
  const reference = total ?? received;
  const [scale, unit]: [number, string] =
    reference >= 1_000_000
      ? [1_000_000, "MB"]
      : reference >= 1000
        ? [1000, "kB"]
        : [1, t("packageStatus.bytes", { count: reference })];
  if (total != null && total > 0 && received <= total) {
    return {
      label,
      transfer: t("packageStatus.transferTotal", {
        received: number.format(received / scale),
        total: number.format(total / scale),
        unit,
      }),
      percent: (received * 100) / total,
    };
  }
  return {
    label,
    transfer:
      received > 0
        ? t("packageStatus.transfer", { received: number.format(received / scale), unit })
        : undefined,
    percent: null,
  };
}

function modelPackageTask(kind: ModelKind, model: ModelPackage): BackgroundTaskView | null {
  const operation = model.operation;
  if (!operation) return null;
  const running = operation.state === "running";
  const unknown = running && Boolean(model.readError);
  const progress = running && !unknown ? modelPackageProgress(operation) : undefined;
  return {
    id: modelPackageActivityId(operation),
    sourceId: operation.id,
    kind: "library",
    title: t(title[kind]),
    controlState: unknown ? "queued" : running ? "running" : "terminal",
    status: unknown
      ? t("packageStatus.unknown")
      : running
        ? t("packageStatus.running")
        : operation.state === "completed"
          ? t("packageStatus.installed")
          : t("packageStatus.unfinished"),
    tone: unknown ? "attention" : running ? "active" : operation.state,
    animateUnknownProgress: true,
    summary: unknown
      ? t("packageStatus.readFailed")
      : progress
        ? progress.label
        : operation.state === "completed"
          ? t("packageStatus.complete")
          : t("packageStatus.next"),
    error: operation.state === "failed" ? operation.error : undefined,
    progress: progress?.percent ?? null,
    progressDetail: progress?.transfer,
    elapsedSeconds: null,
    etaSeconds: null,
    finishedAt: running ? null : operation.finished_at,
    details: {
      href: navigationHash({ page: "settings", settingsSection: "modelle" }),
      label: t("packageStatus.open"),
    },
  };
}

export function useModelPackageActivities(active: boolean): BackgroundTaskView[] {
  useTranslation("settings");
  const face = useModelPackage("face", active);
  const visual = useModelPackage("visual", active);
  return [modelPackageTask("face", face), modelPackageTask("visual", visual)].filter(
    (row) => row !== null,
  );
}
