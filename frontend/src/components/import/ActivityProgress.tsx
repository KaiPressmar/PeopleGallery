import { useTranslation } from "react-i18next";
/** Keep the number next to the bar even when task details wrap on narrow screens. */
export function ActivityProgress({ value, label }: { value: number; label: string }) {
  const { t } = useTranslation("tasks");
  const progress = Math.min(100, Math.max(0, value));
  const percent = Math.round(progress);
  return (
    <div className="activity-meter">
      <div
        className="activity-task__progress"
        role="progressbar"
        aria-label={t("progressFor", { name: label })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div style={{ width: `${progress}%` }} />
      </div>
      <span aria-hidden="true">{percent} %</span>
    </div>
  );
}
