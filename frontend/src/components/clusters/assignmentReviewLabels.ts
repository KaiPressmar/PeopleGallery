import type { AssignmentReviewCase } from "../../utils/api";

export function caseTitleKey(item: AssignmentReviewCase) {
  switch (item.reason_code) {
    case "conflicting_backup_evidence":
      return "backupConflict";
    case "unusual_cluster":
      return "unusualGroup";
    case "mixed_cluster_pair":
      return "unusualPair";
    case "distinct_faces_exact_photo_copies":
      return "separateCopies";
    case "distinct_faces_unnamed_exact_copies":
      return "separateCopies";
    case "trusted_profile_conflict":
      return "refConflict";
    default:
      return `kind_${item.kind}` as const;
  }
}

export function caseQuestionKey(item: AssignmentReviewCase) {
  switch (item.kind) {
    case "archive":
      return "restoreArchiveQuestion";
    case "same_photo":
      return "sameFaceQuestion";
    case "similar_name":
    case "profile_comparison":
      return "samePersonQuestion";
    case "outlier":
    case "recurrence":
      return "matchPersonQuestion";
    case "weak_pair":
    case "unnamed_copy_conflict":
      return "belongTogether";
  }
}
