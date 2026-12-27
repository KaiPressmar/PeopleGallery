# Face Manager UI review: a calmer photo workspace

**Decision proposed for develop `48f6eac` · 26 December 2026.** Keep the six
destinations, the neutral light and dark palettes and the teal default accent.
Redesign how tools compete with the subject, not the identity of the product.
First fix navigation and recovery, then prove a more compact header in Photos
and People before moving other screens. The findings below describe the baseline before fixes.

This is the follow-up to the [integration review](ui-integration.md), not a
restart of its Map and Settings pilots. The work packages below refine
[U1–U3 and R1](../plans/ui-implementation.md). Use the existing
[design system](../design-system.md), [task model](../information-architecture.md)
and [review criteria](../ui-guidelines.md).

## Evidence and limits

- **Live:** local Vite application and isolated [UI fixture](../../scripts/ui-fixture.py),
  85 photos, two people, three clusters and twelve faces. Visited Photos,
  People, Map, Albums, Filenames and Settings at 1366 × 768. Sampled English
  and German, light and dark, pointer and keyboard, empty Albums, insufficient
  suggestions, a pending model update and completed activity. Measured selected
  states at 1920 × 1080, 660 × 420, 390/360/320 × 844. Increasing root font
  size to 125% was a text stress test, **not** application or browser zoom.
- **Visual:** inspected the linked public example captures, including open
  tools and compact layouts. These have different data and sometimes different
  versions. They support composition judgments, not current runtime assertions.
- **Source:** code paths and risks, not reproduced failures unless marked live.
  No destructive operations, actual restore, external sharing or downloads tested.
  No installed desktop, physical touch, assistive technology or user study.
  Prior test results in the integration review are not new passes.

## Findings in impact order

No destructive write or unrecoverable data loss was demonstrated. P1 means
interrupted operation, potentially incomplete recovery or misleading action
identity; P2 means avoidable effort. Visual changes below are proposals.

### P1 · Interaction and recovery

1. **Live — Albums loses keyboard position.** Focus “All albums” at 1366 × 768,
   resize to 390 × 844: focus becomes `BODY`. The user must find the section
   again. In contrast, ArrowDown on the compact trigger followed by Escape
   returns to “All albums”. [SectionNavigation.tsx:51](../../frontend/src/components/shared/SectionNavigation.tsx#L51)
   observes width and [replaces the controls](../../frontend/src/components/shared/SectionNavigation.tsx#L154).
   Transfer focus only when it was inside the replaced branch. Retest both
   directions, with the menu open, with focus elsewhere and with a non-first
   section active. Do not select another section on resize.
2. **Live — the last global tool runs out of space.** With an update offered
   and one activity badge, the German dark theme button ended at x=395.5 in
   a 390 px window and x=349.6 at 320 px; at 360 it fit (x=352). English light
   at 390 ended at x=394.1, or 413.1 with enlarged text. At 390 the first
   German photo began around y=316. This is a partial overrun, not proof the
   button is unusable. [workspace-history.css:215](../../frontend/src/components/layout/workspace-history.css#L215)
   keeps groups on one line. Budget by available space: demote appearance to
   the existing More menu first, then shorten Import with a named icon.
   Keep history, import and activity progress reachable. Sweep widths between
   breakpoints with and without notices; no page-level horizontal overflow.
3. **Live — labels change between sight and speech.** Photos shows “Photos
   select” and “To album add”; accessible names are “Select photos” and
   “Add to album”. The picker itself says “Add to album”. Replace word
   assembly in [PeoplePage.tsx:2271](../../frontend/src/components/people/PeoplePage.tsx#L2271)
   and [PeoplePage.tsx:2392](../../frontend/src/components/people/PeoplePage.tsx#L2392)
   with complete localized phrases. In Anna’s profile, choose “Weitere Prüfungen”
   → “Passende Gesichter”: the collapsed control displays the latter but
   still announces the former. [PersonWorkspaceNavigation.tsx:85](../../frontend/src/components/clusters/PersonWorkspaceNavigation.tsx#L85)
   and [ActionPopover.tsx:77](../../frontend/src/components/shared/ActionPopover.tsx#L77)
   should use the visible destination as the name and group context as a
   description. Check visible text is contained in the accessible name in
   both languages, including compact labels and after switching review tools.
4. **Source — incomplete filename outcome.** [ImageRenamePage.tsx:981](../../frontend/src/components/renaming/ImageRenamePage.tsx#L981)
   prioritizes recovery paths, then limits ordinary errors to remaining slots
   out of 12, plus 12 skips and 12 successes. The shown/total label is honest,
   but the report cannot reveal the next returned item. Keep recovery paths
   first; add paged, filterable details for all returned records. Distinguish
   unavailable records from hidden rows; verify upstream limits before promising
   completeness. Test 13 ordinary errors plus one recovery path and mixed
   outcomes; find the last failure without running the rename again.

### P2 · Continuity and feedback

- **Source — two different draft rules.** [SettingsPage.tsx:436](../../frontend/src/components/settings/SettingsPage.tsx#L436)
  guards filename edits on unload, not the [log level draft](../../frontend/src/components/settings/SettingsPage.tsx#L1937).
  Aggregate dirty flags, distinguish Discard from restoring defaults, retain
  drafts on failed save. Test both drafts together; saving one must not clear
  the other. Immediate appearance changes should not raise this warning.
- **Source — retry may repeat the same failure.** [ErrorBoundary.tsx:25](../../frontend/src/components/shared/ErrorBoundary.tsx#L25)
  remounts children but [App.tsx:85](../../frontend/src/App.tsx#L85) retains
  lazy component identities. A rejected lazy load can remain cached. Simulate
  a failed first module load, restore availability and verify a real retry.
  Keep ordinary render retry local; offer an explicit app reload with draft
  protection if the module cannot be retried.
- **Source — mobile viewer loses its origin.** [LanLibrary.tsx:600](../../frontend/src/components/lan/LanLibrary.tsx#L600)
  maps a profile photo to Photos, keeping the profile return only in memory.
  Preserve a validated origin within the authorized session. Test profile →
  original → reload → Back, then revoke access; never restore private content
  after revocation. Keep direct photo links usable without an origin.
- **Live DOM — old announcement after a language switch.** The polite status
  retained “All background tasks are complete” under German UI. This does
  not prove it was spoken twice. [BackgroundTasksStatus.tsx:1321](../../frontend/src/components/import/BackgroundTasksStatus.tsx#L1321)
  stores translated text. Clear stale events or render from event data; test
  language changes during and after completion without duplicate announcements.

## Visual review by task

Each row identifies what to keep, what to simplify and a task that could
disprove the change. These are visual hypotheses unless tied to a finding above.

| Surface and evidence                                                                                                                                                                                                         | Keep → change                                                                                                                                                                                                                                             | Acceptance task                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Photos](../screenshots/photo-library.webp), [open filters](../screenshots/photo-filters.webp), [compact](../screenshots/photo-library-compact.webp)                                                                         | Keep the contact sheet and anchored filters. Search, face overlays, album, favorites, density and selection compete in a long row. Put face presentation under View, retain a direct marker toggle when editing. Keep source and active criteria visible. | Filter an album by day, open an original, return, clear only the date. A frequent face reviewer must not need extra steps to toggle markers during review. |
| [Gallery](../screenshots/photo-gallery.webp), [compare](../screenshots/photo-comparison.webp), [face editing](../screenshots/face-assignment.webp), [video](../screenshots/video-frame.webp)                                 | Keep dark surroundings, separate comparison panes and direct playback. Align file identity and local actions; separate destructive library removal from metadata. Give the active face a two-tone outline, not the photo selection check.                 | Open a face with markers hidden, cancel a correction, compare two originals, return to the same tile. No change to other faces or selection.               |
| [Directory](../screenshots/people-directory.webp), [review](../screenshots/people-review.webp), [profile](../screenshots/people-profile.webp), [archive](../screenshots/people-archive.webp)                                 | Portraits work well; suggestion cards repeat frames and group actions. Use one person heading with count, aligned crop strips and a verb beside the affected group. Distinguish people, groups and faces. Keep history and archive recovery discoverable. | Inspect one group, skip another, assign only two crops; check new results do not join the selection. Recover an archived crop.                             |
| [Map](../screenshots/photo-map-overview.webp), [trip](../screenshots/photo-map-selected-journey.webp), [compact results](../screenshots/photo-map-compact-photos.webp)                                                       | Retain full geography at rest. In a trip, the stop list, map tools and print command compete. Put place and visit above stops, separate framing from fixing an area, move print beside trip actions.                                                      | Find the second visit, fix an area, pan, open a photo and return. Camera, scope and stop remain distinct; Trips remains directly reachable.                |
| [Albums](../screenshots/albums.webp), [suggestions](../screenshots/album-suggestions.webp), [removal](../screenshots/album-remove-confirmation.webp)                                                                         | Keep cover-led browsing and explicit removal consequences. In the live empty library, type filters precede the invitation to create. Suppress irrelevant filters only for a genuinely empty collection, not zero search results.                          | Create the first album or start from Photos; distinguish clearing filters from creating a new album. Remove membership without deleting originals.         |
| [Photo book](../screenshots/photobook.webp), [compact](../screenshots/photobook-compact.webp), [ZIP](../screenshots/photobook-zip.webp)                                                                                      | Preserve the large proof. Group format, crop and design around the preview; separate editable draft status from generated output. Avoid nested framed subsections.                                                                                        | Change framing, save, reopen the draft and export. Verify PNG/ZIP are not mistaken for the editable draft.                                                 |
| [Setup](../screenshots/model-setup.webp), [upgrade](../screenshots/model-upgrade.webp), [import](../screenshots/import-sources.webp), [Activities](../screenshots/activities.webp)                                           | Retain opt-in and deferral. Explain one-time size versus future policy beside the choice. Show folder identity, progress and next action before historical or technical detail.                                                                           | Defer setup, import two identically named folders, hide progress, resume at new faces. Hide must not cancel; unknown status must not trigger a download.   |
| [Filenames](../screenshots/filenames.webp), [naming settings](../screenshots/settings-filenames.webp)                                                                                                                        | The before/after columns are useful. Filters, selection and pagination stack above the rows. Put paging near the list and keep the selected count beside Review. Align changed name parts and expose full paths.                                          | Cross pages, inspect a conflict, cancel, then inspect a mixed result without broadening the affected set.                                                  |
| [Settings](../screenshots/settings.webp), [search](../screenshots/settings-find.webp), [backup](../screenshots/restore.webp), [shared library](../screenshots/shared-library.webp), [hardware](../screenshots/hardware.webp) | Preserve searchable navigation and safe Cancel focus. Make current value, device/library scope and save timing a consistent row. Separate routine preferences from repair and replacement.                                                                | Find backup by search, inspect consequences and cancel. Return to the query. Verify diagnostic detail stays available without crowding normal choices.     |
| [Help](../screenshots/help.webp), [updates](../screenshots/updates.webp), [appearance](../screenshots/appearance.webp), [seasonal theme](../screenshots/winter-village.webp)                                                 | Keep contextual guidance and optional personalization. Give Help, tour and release dialogs the same close placement and return behavior. Decorative effects must not compete with progress or focus.                                                      | Resume help, dismiss an update and return to the original task with custom accent and reduced motion.                                                      |
| [Sharing](../screenshots/wlan-access.webp), [phone](../screenshots/wlan-mobile.webp)                                                                                                                                         | Keep the phone's smaller destination set. Separate invitation expiry from connected-device status and stopping all sharing. Match desktop source and Back vocabulary, not its density.                                                                    | Pair two clients, disconnect one, verify the other remains active; test expiry separately from revocation.                                                 |

## Proposed composition: the contact sheet is the visual anchor

Use the same leading edge for title, scope and first subject. Give photos a
continuous field with 6 px gutters, portraits circular crops and maps an
unbroken canvas. Use the existing system face, 24–32 px titles, 18 px section
names, 16 px reading text, 14 px controls and 12 px secondary metadata.
Separate tools by 8 px and groups by 16 px. Reserve outlines for inputs,
focus and media states; use elevation only where a layer overlaps content.
Keep canvas white/graphite, the sidebar one tonal step away, teal for current
location and a single main action, and explicit danger text for destructive
choices. Do not hard-code these defaults over custom accents.

**A — preferred:** retain navigation and replace only the local tool row on
selection. Keep a stable scope line. Do not add a second permanent inspector.

```text
Resting desktop                         Active selection, same grid origin
Photos     All photos · 85              Photos     All photos · 85
[Search…] [Filters 2]  View  Select     3 selected   Add to album   More   Exit
2026 ─────────────────────────────      2026 ─────────────────────────────────
[ photo ][ photo ][ photo ][ photo ]    [✓photo ][ photo ][✓photo ][✓photo ]

Compact                                 Compact, focused detail
Photos       Album: Coast               ‹ Coast          2 of 18
[Search…] [Filters 2]                   [        original        ]
View             Select                 [                        ]
[ photo ][ photo ]                      Favorite   Details   More
```

**B — alternative:** a persistent source tree and right-hand inspector with
one central grid. Faster for repeated metadata comparison, but at the cost of
visible photos and two new panel states on small windows. Prefer A for browsing;
keep the inspector in the gallery and print editor where it changes the work.
Compare both with identical tile sizes: find a filtered photo, then inspect
ten consecutive originals. Reconsider A if repeated detail access costs extra
actions without recovering visible media. Do not remove direct actions merely
to shorten the row.

| Intent                        | English proposal            | German proposal                     |
| ----------------------------- | --------------------------- | ----------------------------------- |
| Start selection               | Select photos               | Fotos auswählen                     |
| Act on the selected set       | Add 3 photos to album       | 3 Fotos zum Album hinzufügen        |
| Inspect a fixed map result    | Show 18 photos in this area | 18 Fotos in diesem Bereich anzeigen |
| Leave a draft without saving  | Discard changes             | Änderungen verwerfen                |
| Recover a filtered empty view | Clear filters               | Filter zurücksetzen                 |

Use catalog plurals, not sentence fragments. Keep object IDs, localized
display names and return destinations separate.

## Delivery slices and refactoring boundaries

1. **U1/U2 · Repair first.** Add regression cases for the three live P1
   findings, then fix names, focus handoff and compact utility priority in
   separate small changes. Preserve ordinary Escape handling. In parallel,
   **U3** can address the filename report independently of new styling.
2. **D3 follow-up · Consolidate without changing appearance.** Record computed
   states for normal, hover, pressed, disabled, busy and focused buttons in
   the [existing style guide](../../frontend/src/styleguide.tsx).
   [global.css:2365](../../frontend/src/styles/global.css#L2365) and
   [neon.css:1084](../../frontend/src/styles/neon.css#L1084) set competing
   borders and fills. Move agreed roles to [ActionButton](../../frontend/src/components/shared/ActionButton.tsx)
   and theme tokens. Migrate one standard dialog and a sibling, compare both,
   then remove only unused overrides. Keep gallery and map contrast local.
3. **U1/U2 · Pilot A.** Compose existing [LibraryFilterBar](../../frontend/src/components/shared/LibraryFilterBar.tsx)
   and section controls in Photos and People. Use available container space
   for local tools; use [effective width](../../frontend/src/utils/workspaceZoom.ts)
   for the shell. Check 660 px at 125% app zoom separately from text scaling.
   Keep queries, selected IDs, writes and stale-result checks in their domains.
   Split command navigation from form popovers only where arrow-key and focus
   contracts differ. Do not impose menu semantics on date or text fields.
4. **U1/U2 · Extend validated behavior.** Migrate Albums, viewer, comparison,
   review and archive, then Map, trips and print. Reuse section switching and
   return behavior, not a universal page grid. Keep virtual row calculations
   aligned with gutter changes. Gate each migration on the task above.
5. **U3 · Finish supporting flows.** Address drafts, load recovery, status
   language and LAN origin independently. Apply proven controls to setup,
   import, Activities, maintenance, updates and help. Preserve offline operation,
   deep links, user decisions and device-specific permissions.
6. **R1 · Acceptance.** Compare same fixture, density, theme, zoom and open
   state before/after. Record first visible media position, complete tiles,
   actions to result, wrong-target attempts, focus after return and any
   assistance needed. No increase in steps for routine browsing, no horizontal
   page scroll, no implicit selection changes, no missed recovery item.
   Test unfamiliar and repeat users separately; these targets are not results.

**Regression anchors already observed:** at 1920 × 1080 the first photo
stayed at y≈188 through opening and closing Filters. Escape returned to Filter
at 660 × 420 in German. Cancelling Add to album retained one selection and
returned focus to the action. Preserve all three.

For implementation, run affected browser flows via [check-ui.sh](../../scripts/check-ui.sh)
and the [validation workflow](../../.agents/skills/face-manager-validation/SKILL.md).
Cross EN/DE and light/dark on pilot tasks at 1366 × 768, 1920 × 1080 and
390 × 844, then sample short windows, long paths, six-digit counts, custom
accent, reduced motion, busy, offline, failed and stale states. Include keyboard,
touch and screen-reader checks. Verify installed Windows and Ubuntu separately.
Refresh affected English README images, bilingual help and release notes only
when behavior ships. Keep each migration reversible without reverting domain
data or changing stored decisions.

## Implementation follow-up

The eight numbered and bulleted findings above are addressed separately from
the proposed visual redesign. Compact navigation transfers focus and moves
the theme menu into More. Toolbar labels use whole translated phrases and the
profile review trigger names its visible destination. Rename results now page
through all returned details, with recovery first. Log-level changes participate
in the unsaved-settings warning. Failed workspace imports offer an explicit
app reload with a warning; ordinary render failures still retry locally.
Activity announcements translate from state rather than cached sentences.

The phone viewer keeps the profile in its route, including while moving between
photos. This does **not** extend authorization: after reloading the phone page
a new invitation is still required. The [LAN regression](../../frontend/tests/lan-browser-flow.cjs)
checks Back, direct photo links and removal of private content after revocation.

On the running development library, the Photos header fit at 320, 390, 540,
541 and 660 CSS px with 125% root text size in English and German. The selection
action read “Select photos” / “Fotos auswählen”. The isolated browser scenarios
also covered both directions of the album breakpoint, mixed filename results,
failed settings saves, a failed module import and switching languages after
activity completion. These are DOM and keyboard checks, not a screen-reader
or installed desktop certification. The broader design pilots remain proposed.

## Integrated review

Keep the existing map and settings navigation. Map results already open on demand and a second permanent inspector would consume the photo area. The settings search and separate draft actions passed navigation and failed-save recovery. Retain the compact selector and test actual completion time before adding another navigation level. A trip opens in the existing review dialog. Reasons expand beside individual candidates. Save choices appears after an edit, with Undo beside it. The English 390 × 844 public example shows two complete photo rows and a reachable album action.

Chromium checks covered responsive pages at 320 and 390 CSS pixels, gallery focus return, keyboard navigation, both themes, German and English rename outcomes, language changes during activity announcements, and map-to-album transfer with a separately inferred photo. Album checks exercised 320 px evidence, undo and a simulated incomplete reverse result. The public English captures use the production build. Physical screen readers, native desktop shells and the full theme, language and viewport matrix remain unverified.

## Whole-workspace follow-up after #377

The review combined public screenshots of the six workspaces and their details with a live Chromium sweep in English and German at 1270 × 800, 740 × 420 and 320 × 568. The sweep checked horizontal bounds of controls, heading order, visible text and keyboard focus. Smaller targeted checks covered dialogs, menus, larger text, light and dark colors, accent colors and zoom. This is a sample of interactive states. It does not cover every combination of platform, language and input device.

| Task                       | Observation and decision                                                                                                                                                                                                     | Retest                                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find a destination         | The main destinations fit the existing navigation. Preserve the active page while arrows move focus. In a compact window Down opens More, then Escape returns to its button.                                                 | Wide and compact navigation, history, keyboard and nested menus                                                                                                |
| Find a setting             | “Dark mode” and “Sprache ändern” returned nothing. At the compact breakpoint focus fell back to the document. Use recognizable icons with labels, matched headings and the same query across sizes.                          | Type a phrase, arrow to a result, resize, open and dismiss the finder                                                                                          |
| Review people              | A shared nickname could select the first profile. Require a choice when ambiguous. In a short window the fixed footer left as little as 6 px for the name field at enlarged text size. Scroll the whole dialog in that case. | Directory, profile, review and merge target, including 320 × 320 with 20 px text                                                                               |
| Inspect photos and video   | The compact shortcut button covered Save PNG. Put it with the top tools and dismiss the hints before closing the gallery. The trade-off is earlier filename truncation.                                                      | Paused video, details, Tab, Escape, Back, arrow modifiers and export at widths from 320 to 480 px                                                              |
| Review a trip              | At 320 × 568 no photo was visible above the creation form. Use one scroll area in short windows. Keep the footer visible where space permits. Fit header actions beside the title when possible.                             | The first German suggestion at 390 px moved from y=439 to y=398. A full photo row now fits at 320 × 568. Clearing an empty result returns focus to the filter. |
| Inspect a print proof      | The fitted page was cut off at 568 × 320. Move zoom beside the proof in short windows.                                                                                                                                       | Fitted page ends at y=244 above the export bar at y=259. Check full-size zoom and Escape separately.                                                           |
| Compare filenames          | The top pager consumed the last visible row. Keep the range and arrows above the list and the full pager below it. Retain the size control when all results fit.                                                             | First file at 320 × 568 moved from y=566 to y=393 in English. German starts at y=414. Tested 25 → 50 → 25.                                                     |
| Recover from interruptions | Preserve the separate Activities panel, backup confirmation and retry controls. Translate the known unavailable-folder reason while preserving the original path.                                                            | Import recovery, backup, model setup, updates, sharing, onboarding and help                                                                                    |

### Remaining checks

- Check native screen readers, high contrast and native system choosers on Windows and Ubuntu. Voice control still needs evaluation where a card or activity button combines a title, count and status. Automated label checks flagged some of these composite controls.
- Check older public examples for mixed-language text, especially person batches and map visit scopes. Recheck search progress at completion and the compact content-search header with long, scrolled results.
- Repeat on physical mobile browsers and installed packages before release. The [LAN platform matrix](lan-platform-validation.md#validation-and-release-checks) remains open.
