---
name: face-manager-ai-quality
description: Evaluate PeopleGallery recognition, clustering, person suggestions, search relevance and model or index changes. Use for result quality and compatibility, not speed alone.
---

# Evaluate results, not just execution

Identify the changed stage: detection, embedding, retrieval, grouping or review.
Compare the same inputs before and after. Keep permitted photos and embeddings
outside the repository; report aggregates without names, paths or crops.

- For grouping, compare false merges and missed matches separately. Count missed
  detections too, so excluding difficult faces cannot inflate apparent quality.
  Use the [labeled benchmark](../../../scripts/benchmark-face-clustering.py)
  to calibrate by identity, freeze settings, then evaluate held-out identities.
  Use [hard cases](../../../scripts/benchmark-face-hard-cases.py) for image edits
  and [streaming](../../../scripts/benchmark-face-streaming.py) for incremental
  grouping versus reload and rebuild. Synthetic vectors test invariants, not
  accuracy on real faces.
- After regrouping or reindexing an isolated library, verify that assignments,
  rejections, separations and confirmations survive. For model changes check
  [embedding compatibility](../../../backend/tests/test_embedding_space.py)
  and [refresh](../../../backend/tests/test_embedding_refresh.py); matching
  dimensions alone do not make vectors comparable.
- For photo search, compare ranked results at the same depth and scope for
  image queries and English/German text queries separately. Include distractors
  and no-match cases. Distinguish stale index coverage from relevance changes.

Record model versions, actual provider, sample sizes and unresolved gaps. Follow
[validation](../face-manager-validation/SKILL.md) for hardware and fallback checks.
