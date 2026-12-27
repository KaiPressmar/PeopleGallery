---
name: face-manager-ui-review
description: Review rendered PeopleGallery screens and workflows for usability, visual quality, accessibility, complexity and cross-page consistency. Use for UI audits, before/after comparisons and interface acceptance.
---

Judge the result independently of the implementation rationale. A beautiful
screen fails if the next step, affected items or way back are unclear.
Apply the [UI review rules](../../../docs/ui-guidelines.md) within the
[existing validation](../face-manager-validation/SKILL.md).

- Start from a task without naming the expected control. Example: “Find where
  to restore a backup, inspect the consequences and cancel.” Can someone tell
  where to start, what changes immediately and whether cancellation is safe?
- Compare the same public fixture, viewport, zoom, theme and state before and
  after. Inspect the actual open menu or dialog, not only the resting screen.
  Compare a neighboring page for naming, placement, visual weight and behavior.
- Trace keyboard and pointer paths, narrow and short windows, increased text
  size, both UI languages, both themes and relevant empty, busy and error states. Check Escape,
  focus restoration, scrolling, selection and the scope of any write. Use
  isolated data for changes. Note hidden steps and misleading shortcuts.
- Assess composition: what draws attention first? Do scale, spacing, contrast,
  alignment and grouping support the task? Does a secondary tool dominate the
  photo, map or form? Look for lost context as well as visual clutter.

For new flows without a baseline, compare entry, outcome and recovery with a
familiar sibling flow. Check the cost to people who ignore the feature. Use
[Vercel Web Design Guidelines](../web-design-guidelines/SKILL.md) when available to supplement interaction testing,
not as evidence of user success.

Report findings by impact: blocked or unsafe task, avoidable confusion, then
visual refinement. Give the screen/state, evidence, user consequence, smallest
effective remedy and retest. Record what works. Distinguish observed behavior,
static evidence and untested assumptions; never infer user success from a
screenshot or automated pass. Do not edit during a review-only request.
