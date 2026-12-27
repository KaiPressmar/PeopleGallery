---
name: face-manager-backend-review
description: >
  Review a PeopleGallery backend diff or architecture for concrete behavioral,
  data integrity, or maintainability regressions without implementing changes.
---

# Evidence-first backend review

- Confirm the requested comparison base and inspect the relevant diff plus
  unchanged callers. If reviewing an architecture proposal, distinguish what
  the current code does from what the proposal intends to change.
- Trace realistic actions from router, desktop lifecycle or worker entry to
  transaction and observable result. Where relevant, follow the error, retry,
  recovery and library-replacement paths too. Check which lock or epoch actually
  protects each read, write or publication, rather than assuming a helper does.
- Look for changed HTTP or event contracts, stale work after restore, unsafe
  schema upgrades, and any path that changes recorded human decisions. Avoid
  filing hypothetical issues or flagging module size without a concrete cost.
- Use focused checks on isolated fixtures when they can settle a finding. For
  example, [worker startup](../../../backend/tests/test_library_worker_start.py),
  [lock chains](../../../backend/tests/test_lock_chains.py), and
  [assignment review API](../../../backend/tests/test_assignment_review_api.py) cover
  different parts of the runtime contract; select the one that exercises the risk.
- Report findings first, with severity, code location, triggering conditions,
  observable impact and a fix direction. Say when no issue is substantiated
  and distinguish verified behavior from gaps. Leave the reviewed code unchanged.
