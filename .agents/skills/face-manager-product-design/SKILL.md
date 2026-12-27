---
name: face-manager-product-design
description: Design or simplify PeopleGallery journeys, menus, navigation and information architecture. Use for UX planning, confusing workflows, new features and redesign alternatives.
---

Start with what a person wants to accomplish, not the current component tree.
Prioritize task success, accessibility and consistency. Use calm, modern
composition to make the next step apparent.

Read the relevant [user questions](../../../docs/information-architecture.md)
and [roadmap](../../../docs/plans/app-design-and-layout.md). Treat the current
layout as a hypothesis. Preserve user decisions, exact action targets, offline
capabilities and return paths, not unnecessary screens.

- Trace entry → first useful result → decision → correction or return. Describe
  the object, scope, visible evidence and next action in plain English and German. Keep the design rationale in English.
  Identify decisions people must make before seeing anything useful.
- For a confusing flow, compare a simpler arrangement with a structural
  alternative against the same task. Consider removing a mode, combining
  steps or deferring tools until their object exists. Account for repeat users,
  keyboard access and discoverability, not just clicks or visible button count.
- Sketch resting, active and compact states. Show what stays in place,
  what replaces what, and how someone recovers from a mistake. Compare with
  a neighboring workspace. Explain any intentional difference.

For new features, use the [task template](../../../docs/information-architecture.md#schablone-für-änderungen-und-abnahme).
Try an existing entry point before adding navigation. Check the original task
without using the feature. For major changes, use [Frontend Design](../frontend-design/SKILL.md) for an
alternative and [Impeccable](../impeccable/SKILL.md) for critique when available, not for a separate
style per screen.

Example: “Show photos taken here” should not require understanding journeys.
Selecting a place can reveal photos; moving the map must not silently change a
fixed photo set. Make the way back to that place obvious from the original.

Give the preferred flow, trade-off and a realistic task that could disprove
the choice. Separate observations from assumptions.
