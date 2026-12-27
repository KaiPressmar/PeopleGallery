# PeopleGallery UI guidelines

Use the [page and component guide](design-system.md) and [information architecture](information-architecture.md)
to choose where a task belongs. The [reference analysis](design-research.md)
explains the patterns borrowed from Immich, Google Photos and Apple Photos.

Every new or revised screen should answer **Where am I? Which items am I
looking at? What will the next action change?** Apply these rules in English
and German. The [roadmap](plans/app-design-and-layout.md) explains the design,
the [implementation plan](plans/ui-implementation.md) sequences delivery and
the [workflow plan](plans/photo-review-workspace.md) preserves earlier evidence.

## Setup, background work and cleanup

- **Explain both now and later.** Before an automatic download, name the affected
  features, source, approximate remaining size, what stays on the device and
  whether future starts will fetch missing files. Show where to turn that off.
  Distinguish an initial setup that enables searches from an upgrade that
  preserves disabled searches. A one-time upgrade never changes the future download policy. Keep the first-run opt-in unchecked. Opening a notice is not consent.
- **Keep browsing available.** An upgrade notice must not cover or displace
  photos. “Later” / “Später” defers the choice; “Hide” / “Ausblenden” leaves
  work running. Keep progress reachable in Activities. When a button disappears,
  preserve meaningful keyboard focus without interrupting unrelated work.
- **Name the actual state.** Distinguish download, local processing, pause,
  incomplete results, unavailable originals and failed status checks. Unknown
  status is not a missing package. Separate search switches can share one
  indexing job: explain what pausing it affects. A saved face correction is
  not a guarantee that a new comparison is available.
- **Separate cleanup from setup.** Only offer removal when the corresponding
  replacement is ready. Say which obsolete files will be removed and what
  remains. Cancel must remove nothing. Do not imply that disabling downloads
  uninstalls a model or restores the previous one.

## Navigation and tools

- Keep titles, placement and navigation order consistent across sibling views. Group destinations in a compact shared control. Use the selection color only for the active destination. When space is tight, remove icons first; at narrower widths, let the active destination open the other options. Provide a clear way back from profiles and item details.
- When there are only a few values to choose from, show them as clickable options in the first menu. Do not nest a dropdown in a popover that contains nothing else. Use a check mark to indicate the current value.
- During review, switch between neighboring views. Check that the toolbar stays in place, counts keep the same units and search applies only to the visible scope.

| Role                      | Rule                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Navigation**            | Main navigation changes the workspace, for example from Images to People. Place local view controls near the title or the area they change. Name the active destination and make it recognizable. Back follows the current workspace history and does not repeat an earlier action.                                                                                                                |
| **Source and search**     | Show the source (All images, album, import or map area) and current search mode next to the content. Search must not silently expand the visible scope. If a search mode does not support a criterion, name that criterion directly.                                                                                                                                                               |
| **Filters and display**   | Filters change **which** results appear; display settings change **how** they appear. Show when filters are active even when the controls are closed or the window is narrow. Reset filters does not change zoom, grid density or map style. A one-click filter can take effect immediately; a multi-part draft takes effect only on Apply. Cancel discards the draft; Close only closes the view. |
| **Selection and actions** | The active photo, visible results and selected items are distinct sets. The selection toolbar shows “N selected” and replaces the normal tools instead of adding another full toolbar. Name what the action will affect, for example “Add 3 photos to album” rather than “Apply.” New results, navigation or an import must not silently expand a selection.                                       |
| **Status**                | Show feedback where it matters to the task. Distinguish background work, errors, genuinely empty results and the absence of a suggestion that can currently be reviewed. Say why the user is waiting and what they can do next; an ongoing import is not a reason to hide unrelated manual work.                                                                                                   |

A task has at most **one emphasized primary action**. Navigation, filters, status and infrequent tools should not all look like primary actions. Use the same name and predictable placement for the same behavior. Put infrequent actions in a labeled context menu, but not the next required action. No important command should be available only on hover.

- **Actions in the original photo retain their scope.** A face outline identifies a particular person in the photo; Assign person in that context applies only to that face crop. Keep the original visible during a conflict. Returning from the dialog must not change the photo or expand an existing selection.
- **Do not silently include unseen or unreviewed results in bulk actions.** If the whole set is a useful alternative, name it separately and check before the first save that it still matches the confirmed set. Skip does not save a rejection.
- **Use icons deliberately.** A recognizable icon can simplify the toolbar for familiar tools such as search, filters and Back. Keep the verb visible for ambiguous or consequential actions such as assigning, dismissing or applying. Icon-only buttons still need an accessible name and a sufficiently large target.

**Review faces.** Open a face from the grid in light and dark themes, then check the same flow from the gallery. The gallery stays dark until closed. Use the arrow keys to navigate the [face menu](design-system.md#gesichter-auf-fotos), return with Escape and, with face markers hidden, open the portrait from the image details. Test an individual change, a jump between groups and cancellation separately.

## Surfaces, borders and narrow windows

- **Prioritize photos, faces and the map.** Group tools with spacing, alignment, short headings and occasional dividers. Avoid nesting cards when a flat group works. Use borders to identify inputs, actual section boundaries or media states; use shadows primarily to separate overlays from content.
- **Make states visually distinct.** Give keyboard focus its own ring; identify selection with text, a check mark or another non-color cue. A face outline marks a face, not the selection of a photo. Outlines and labels must remain legible on light and dark photos, in both themes and with a custom accent color. Warning colors do not replace a clear statement of the consequence.
- **Prioritize instead of wrapping.** In narrow or short windows, keep the current area, filter and selection status and the primary action accessible. A wide details panel becomes a section or separate view if it would otherwise crowd out the photo. Primary tools must not require horizontal scrolling. Fixed headers and footers must not obscure focused elements.
- **Keep counts intact.** Numbers with thousands separators must not wrap between digits. In lists and categories, align counts in a dedicated column. If two cards are too wide to fit side by side, stack them rather than breaking labels or counts. Test with realistic four- to six-digit values, not just single-digit examples.
- **Reuse existing roles.** The [theme roles](../frontend/src/styles/theme.css) define surfaces, typography, focus and accents. Reuse existing controls for the same behavior. Standardize only after a pattern has worked in several real contexts; do not impose a universal layout on views that serve different tasks.

## Popovers, details and dialogs

- **Tools must not push the main content down.** Show the most common action next to the photo, face, result or map area. Use a short menu near the trigger for infrequent actions, a bounded panel for filters, an inspector for metadata and a separate dialog for input or confirmation. Opening the tool must not change the viewport, selection, scroll anchor or content position. On narrow windows, a dedicated workspace may deliberately replace the view, but it must provide a clear way back.
- **Use inline disclosure only for supplemental information.** Examples include technical details in settings, reasons for a completed operation or an explanation in a separate inspector. Do not use inline disclosure above the grid for core actions, name fields or multi-step filters. Show the title, scope and common actions once; do not reserve empty space for status messages that may never appear.
- **Keep feedback near the task and out of the way.** Show success briefly, with no more than one immediate corrective action. A status message must not grow above the start of the list or media area. Keep actual errors visible; reserve confirmation for decisions rather than making users dismiss successful outcomes. See [Apple: Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback) and [Google Material: Snackbar](https://m3.material.io/components/snackbar/overview).
- **Use motion to explain a transition.** A brief fade can show which view or tool just opened. Do not animate loading, sorting or focus restoration when that would delay the next step. With reduced motion, keep the same content, selection and way back available.
- A **popover** stays anchored to its trigger and contains short options. A **panel or dedicated workspace** shows information or supports longer work on a photo, map or comparison. A **modal dialog** is for a bounded task or deliberate decision, not normal page navigation.
- A standard dialog names the task, affected items and consequence. Let the content scroll while keeping its actions accessible. Use a concrete verb for the primary action, such as “Remove photos from album.” For risky actions, do not focus a destructive action by default. Use the existing [DialogFrame](../frontend/src/components/shared/DialogFrame.tsx) for appropriate standard dialogs; specialized views retain their media area.
- Escape or Back acts on the topmost layer. When it closes, return focus to the trigger or, if that is no longer available, to a meaningful target in the same workspace. Returning from a view must not trigger a save or repeat a previous confirmation.

## What we borrow from other photo applications

| Reference                                                                                                                                                                                                                | What PeopleGallery takes from it                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Immich: web search and map area](https://github.com/immich-app/immich/discussions/31408)                                                                                                                                | Keep common search criteria directly accessible and group advanced criteria. Show photos for the current map area. Keep filters and map actions distinct.                                             |
| [Apple Photos: filter popover](https://support.apple.com/en-lk/guide/photos/pht5f5daeb1b/mac) and [original photo view](https://support.apple.com/en-am/guide/photos/pht8b9ba4aa9/mac)                                   | Identify selected criteria clearly and keep the photo more prominent than the toolbar. Do not copy icons, glass surfaces or toolbar arrangements.                                                     |
| [Google Photos: mobile photo view](https://support.google.com/photos/thread/354436763?hl=en) and [stacks on the desktop web](https://support.google.com/photos/answer/14169846?co=GENIE.Platform%3DDesktop)              | Separate photo information, common actions and infrequent tools. Show the cover photo and the other items in the stack. Do not adopt bulk actions whose real scope only becomes clear after clicking. |
| [Lightroom Classic: comparison](https://helpx.adobe.com/lightroom-classic/desktop/viewing-photos/browse-compare-photos.html) and [digiKam: window layout](https://docs.digikam.org/en/main_window/interface_layout.html) | Distinguish the active photo, reference and multiple selection. Separate sources, media area, inspector and status without permanently installing dense professional panels.                          |

## Checks for the existing UI review

- At 1366 × 768 and 1920 × 1080, does the content come first even with a realistically long collection? Compare before-and-after Playwright screenshots with equally sized media tiles in both narrow and wide windows. Capture the actual open filter, menu, selection toolbar or dialog too. Do the position of the active crop and focus stay predictable when opening, closing and pressing Escape?
- Can users find the primary task without instructions? What is active, filtered or selected? Does the displayed scope match the action that actually runs?
- Are the primary task and the way back still accessible in a small window, with larger text and when using a keyboard? Are selection and focus distinct in light and dark themes?
- Does the visible feedback match loading, errors, empty results and concurrent work? After an action or closing a view, are focus and any still-valid selection restored appropriately?
- Review the affected UI in English and German. Keep README screenshots in English only.

PeopleGallery examples: The [album removal confirmation](screenshots/album-remove-confirmation.webp) names the album, the number of photos and what stays unchanged. The [photo comparison](screenshots/photo-comparison.webp) shows why working views do not belong in standard confirmation dialogs. These illustrate individual behaviors, not blanket approval of existing layouts. Explain justified departures in the normal review rather than adding another approval step.
