import { useTranslation } from "react-i18next";
import LoadingStatus from "../shared/LoadingStatus";
import { semanticModelProgress } from "./semanticModelProgress";
import type { ModelActivity } from "./useSemanticSearchStatus";

export default function SemanticModelActivity({ activity }: { activity?: ModelActivity }) {
  const { t: copy } = useTranslation("workspace");

  if (!activity) return null;
  if (activity.state === "running") {
    const { text, percent } = semanticModelProgress(activity);
    return percent === undefined ? (
      <LoadingStatus>{text}</LoadingStatus>
    ) : (
      <div>
        <p>{text}</p>
        <progress aria-label={copy("transferringModelPackage")} max={100} value={percent} />
      </div>
    );
  }
  if (activity.state === "failed") return null;
  return <p role="status">{copy("searchModelInstalled")}</p>;
}
