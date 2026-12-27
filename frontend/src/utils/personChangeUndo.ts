import i18next from "i18next";
import { fetchFaceActionHistory, replayFaceAction } from "./api";

/**
 * Undo a person change (rename, merge) that was just recorded in the change history.
 * Only the newest undoable step can be undone; once something else happened after it, this says so.
 */
export async function undoRecordedPersonChange(actionId: string): Promise<void> {
  const history = await fetchFaceActionHistory();
  const action = history.undo;
  if (!action || action.id !== actionId) {
    throw new Error(i18next.t("review:undoOvertaken"));
  }
  await replayFaceAction("undo", history, action);
}
