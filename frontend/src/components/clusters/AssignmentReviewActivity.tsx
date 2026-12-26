import i18next from "i18next";
import { useTranslation } from "react-i18next";
import { createContext, useContext, type ReactNode } from "react";
import { useVerifiedActivitySnapshot } from "../../hooks/useVerifiedActivitySnapshot";
import { API_BASE, requestJson } from "../../utils/api";
import type { ClustersEvent } from "../../utils/events";
import { countWithLabel } from "../../utils/germanFormatting";

interface AssignmentReviewSnapshot {
  library_id: string;
  phase: "idle" | "waiting" | "running";
  checked_faces: number;
}

export const ASSIGNMENT_REVIEW_ACTIVITY_ID = "library:assignment-review";
const ActivityContext = createContext<AssignmentReviewSnapshot | undefined>(undefined);

export function assignmentReviewActivityLabel(snapshot: AssignmentReviewSnapshot) {
  const phase =
    snapshot.phase === "running"
      ? i18next.t("review:checkingFacesForPossibleMistakes")
      : snapshot.checked_faces > 0
        ? i18next.t("review:moreFacesAreAwaitingReviewLabel")
        : i18next.t("review:theCheckIsPending");
  return snapshot.checked_faces > 0
    ? `${phase} ${countWithLabel(snapshot.checked_faces, i18next.t("review:faceReviewed"), i18next.t("review:facesReviewed"), i18next.language)}.`
    : phase;
}

export function AssignmentReviewActivityProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation("review");
  const snapshot = useVerifiedActivitySnapshot(
    (signal) =>
      requestJson<AssignmentReviewSnapshot>(
        `${API_BASE}/assignment-review/activity`,
        { signal },
        t("couldNotLoadTheReviewStatus"),
      ),
    (activity) => activity.phase !== "idle",
    {
      topics: ["assignment-review", "clusters"],
      shouldReload: (topic, event: ClustersEvent | undefined) =>
        topic === "assignment-review" ||
        !["background_progress", "library_identity"].includes(event?.reason ?? ""),
    },
  );
  return (
    <ActivityContext.Provider value={snapshot?.phase === "idle" ? undefined : snapshot}>
      {children}
    </ActivityContext.Provider>
  );
}

export function useAssignmentReviewActivity() {
  return useContext(ActivityContext);
}
