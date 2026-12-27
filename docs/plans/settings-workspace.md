# Settings workspace

## Goal and constraints

Make a preference easy to locate, change, verify and undo. Keep six stable section addresses, search aliases, browser history and the current distinction between immediate preferences and explicit writes. Preserve the separate restore and regroup confirmation flows. Use the existing [UI guidelines](../ui-guidelines.md) and [implementation plan](ui-implementation.md).

## Implementation sequence

1. **Find a task.** Keep one scrollable document with its existing section anchors. Replacing it with mounted-on-demand tabs risks losing drafts and breaking links to individual controls. Separate the task index from the application rail using surface and spacing, reserve the stronger accent for the active destination, and preserve keyboard focus and the query across breakpoints. Route Ctrl+F to the visible finder on narrow screens. Keep long translations readable and remove repeated headings in short windows.
2. **Edit safely.** Keep filename and diagnostic changes independent. Identify pending drafts from navigation, including in compact mode. Keep a preview and local save action within reach for long filename forms. Keep defaults and discard distinct. A delayed request must only change its own progress label. Preserve failed edits, keyboard focus after discard and the existing unload warning. Avoid covering fields at high zoom or in short windows.
3. **Organize the six sections.** Put theme, language and accent ahead of seasonal decoration. Use compact visual theme choices. Align model actions with their size, permission and status text. Give filename rules a clear example, grouping a readable scale and updates an installed version and check action. Group maintenance by task and keep restore separate from export.
4. **Polish.** Reuse theme tokens and icons. Use short transitions for active destinations and feedback, keep click targets fixed and respect reduced motion. Provide matching English and German wording, help, public screenshots and release notes.

## Acceptance and review

- Compare both themes and languages at desktop and compact widths, including 320 px with larger text and 568 × 320. Check first visible control, wrapping, keyboard focus, sticky regions and section tracking.
- Search for backup by keyboard, open it, return and clear the query. Verify section links, compact search dismissal and resizing.
- Edit two drafts, save one with a delayed response, fail the other and discard by keyboard. Check navigation markers, feedback, actual request scope and unload protection.
- Check model setup, automatic updates, grouping confirmation and maintenance without changing a real library. Run focused browser checks and the complete project gate. Independently review risks before implementation and verify the resulting diff before merge.

## Independent review decisions

- Keep filename, log and update writes serialized because each returns a full settings snapshot. The progress label belongs to its originating form. Theme preferences keep their existing independent save path.
- Keep the native compact picker, render its selected value with wrapping and label the pending maintenance task. Verify Escape after a search result and on switching to the desktop index.
- A second review reproduced an obscured heading at 320 × 568 with two drafts and enlarged text. Measure the live switcher height for section anchors and scroll tracking. Keep the filename preview in flow on short screens where a sticky bar would consume the editing area.
- Replace the repeated expertise badge with task-specific guidance next to the precision control. Show the effect on new and existing faces separately. Keep detailed calculations in one disclosure and retain confirmation before regrouping.

## Adaptive grouping

Use the existing idle worker to check confirmed examples from the active embedding space. Validate candidate thresholds separately before using them for grouping and person matching. Keep current thresholds if examples are insufficient. Preserve an explicit manual choice, allow returning to automatic mode without enough examples, and show the slider only in manual mode. Switching modes must never start a full regroup. Test both transitions across reloads, a stale write, a sparse library and unchanged input. This concerns face comparisons, not detection or model downloads.
