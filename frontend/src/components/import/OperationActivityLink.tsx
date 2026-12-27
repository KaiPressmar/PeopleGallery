import { useTranslation } from "react-i18next";
import { showActivity } from "./activityNavigation";
import { useOperationActivities } from "./operationActivity";

export default function OperationActivityLink({ activityId }: { activityId?: string }) {
  const { t } = useTranslation("tasks");
  const activities = useOperationActivities();
  if (!activityId || !activities.some((activity) => activity.id === activityId)) return null;
  return (
    <button className="secondary-button" type="button" onClick={() => showActivity(activityId)}>
      {t("viewActivity")}
    </button>
  );
}
