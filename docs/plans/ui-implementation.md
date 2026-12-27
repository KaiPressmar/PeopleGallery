# PeopleGallery implementation plan: one product, two languages

**Purpose:** Make finding, reviewing and organizing photos easier across the
desktop and LAN interfaces. Keep the primary content in view and give similar
actions the same meaning, location and response. New features follow the same
rules without waiting for the redesign to finish.

This is the delivery sequence for the [design roadmap](app-design-and-layout.md).
The [photo, people and map plan](photo-review-workspace.md) supplies interaction
contracts and localization examples. Its older layouts and the historical
stages in the roadmap are evidence, not a second backlog. Follow the
[refactoring boundaries](app-refactoring.md) when changing code.

## Status and dependencies

**Baseline: develop at `ecd2646`.** The [model migration](../reviews/model-migration.md)
already implements new setup and upgrade paths, per-device automatic downloads,
shared photo indexing and manual face correction handling. Preserve these
behaviors while improving discoverability and localization. The work below
does not introduce another model migration or a switch back to retired models.

**Integration status:** See the [task inventory, pilot decisions and evidence](../reviews/ui-integration.md).
See the [application-wide UI review and redesign slices](../reviews/ui-redesign-2026-12.md) for the next U1–U3 and R1 priorities.

The pilots and the shared language infrastructure are implemented. The table
distinguishes integration from exhaustive application and platform acceptance.
Use public fixtures and repeat only the affected tasks while iterating.

| ID    | Depends on                                  | Outcome                                                  | Status                            |
| ----- | ------------------------------------------- | -------------------------------------------------------- | --------------------------------- |
| D1    | —                                           | Screen inventory and baseline tasks                      | Inventory and gaps recorded       |
| D2    | D1 sample                                   | Evaluated local and external skills                      | Local + pinned references         |
| D3    | D1, D2 findings                             | Selected visual direction and working component examples | Pilot layouts selected            |
| L1    | —                                           | Offline language infrastructure and catalog tests        | Bundled and tested                |
| L2    | L1                                          | Desktop, API and LAN language boundaries                 | Native packaging open             |
| M1–M2 | D3, L1                                      | Explore places, then visits and journeys                 | Browser pilots exercised          |
| P1–P2 | D3, L1                                      | Find settings, then change or recover safely             | Browser pilots exercised          |
| U1–U3 | Both pilots, L2 for native and LAN coverage | Consistent remaining workspaces                          | Primary journeys; gaps listed     |
| T1–T2 | Independent of redesign                     | Faster feedback without weaker coverage                  | Timed parallel gate               |
| R1    | L2, M, P, U                                 | Cross-product acceptance and documentation               | Integration evidence; matrix open |

Update the relevant row with a PR or evidence link and any remaining gap.
Do not mark an entire workspace complete when only one path was checked.

## D1 — Observe the current application

Use the current [first run](../screenshots/model-setup.webp),
[compact upgrade](../screenshots/model-upgrade-compact.webp),
[model settings](../screenshots/settings-models.webp) and
[index activity](../screenshots/photo-index-activities.webp) as starting points.
Capture fresh, upgrade and already-configured profiles separately. Do not
mistake an upgrade notice for a first-run dialog or infer keyboard behavior
from these images.

1. Start with [workspace destinations](../../frontend/src/components/layout/workspaceDestinations.ts)
   and [navigation](../../frontend/src/utils/navigation.ts). Follow each entry
   through secondary menus, deep links, dialogs, cancellation and Back. Include
   first run, setup, recovery, offline use and the separate LAN entry.
2. Record one row per task in the existing review: entry, user goal, first
   useful result, visible scope, distractions, correction path, viewport,
   locale, screenshot and reproducible failure. Separate observed problems
   from hypotheses based on old screenshots.
3. Prioritize unsafe actions or lost work, then blocked tasks and repeated
   detours, then visual inconsistencies. Count unnecessary decisions, wrong
   turns and content displaced by tools. Keep tile size and data constant.
   Use [realistic library sizes](../../scripts/check-ui-scale.sh) for dense grids.
4. Ask someone unfamiliar with the layout to try the pilot tasks without
   control names when possible. Record assistance and mistakes separately
   from automated browser results. Do not equate fewer clicks with success.

**Exit:** Each primary and secondary area has an owner by feature, a baseline
or explicit evidence gap, and a priority. The map, Settings and Photos have
comparable wide and compact examples including an open tool.

## D2 — Improve and evaluate the skills

Follow [S1–S4](app-design-and-layout.md#arbeitsplan-für-die-designskills)
using the same seven probe tasks. Save answers from the current local skills
before changing them. Do not show the expected answers to the reviewer.

- [Product design](../../.agents/skills/face-manager-product-design/SKILL.md):
  identify the task, object, entry, recovery and an alternative. Check the
  cost to people who do not use a new feature.
- [Design system](../../.agents/skills/face-manager-design-system/SKILL.md):
  compare a sibling screen and choose reuse, extension or a local exception.
  Show where state lives and how the surface changes at narrow widths.
- [UI review](../../.agents/skills/face-manager-ui-review/SKILL.md): report
  evidence, user impact and retest. A screenshot cannot prove keyboard
  operation, safe writes or comprehension.
- [Validation](../../.agents/skills/face-manager-validation/SKILL.md): select
  checks once for the affected behavior, not once per skill.

Inspect upstream licenses, scripts, hooks, external calls and required
references before project-local installation. Record source and pinned version
or revision, using [the existing lock](../../skills-lock.json) where supported.
Do not overwrite project settings, add competing design documents or send
private photos to external services.

Evaluate **Impeccable** for critique and **Vercel Web Design Guidelines** for
interaction checks first. Then compare **Anthropic Frontend Design** for an
alternative visual composition and **Design System Patterns** for component
boundaries. Compare local-only and assisted results separately. Record the
concrete finding each adds, conflicts, adopted or rejected recommendations
and extra effort. Keep local operation possible without external tools.
Validate discovery, references, metadata and the documentation-only negative
control. Repeat affected probes after updates; restore the known version on
regression. No new browser tooling is required for this work.

## D3 — Choose the visual direction using real screens

Prototype two versions of the same map, Settings and Photos tasks: simplify
the current layout versus regroup navigation, content and tools. Use the same
images and copy. Compare initial view, active selection, open tool and return.
Borrow combined search criteria from Immich, place-to-photo navigation from
Google Photos and compact contextual filters from Apple Photos, not their
branding. Keep the [reference analysis](../design-research.md) as rationale.

Use a neutral photo-first canvas, restrained accent, aligned edges, readable
system typography and spacing that groups related controls. Test busy photos
behind overlays. Reserve strong emphasis for the current decision. Distinguish
selection, keyboard focus, active navigation and danger without color alone.
Preserve room for the subject before reducing text or hit targets.

Use [theme roles](../../frontend/src/styles/theme.css), [shared controls](../../frontend/src/components/shared)
and the [live style guide](../../frontend/src/styleguide.tsx). Demonstrate
navigation, action menus, search, filters, selection, setting rows and dialogs
with long labels, empty, loading, disabled and error states. Share semantics
and behavior, not a universal page grid. Keep writes in the owning feature.
Extract a new shared pattern only after comparing real consumers. Retire
superseded CSS after migrating and checking the last caller.

**Exit:** Document the selected composition and rejected trade-off for both
pilots. Verify a comparable Photos screen still feels related. Update the
[design system](../design-system.md) rather than creating a parallel UI kit.

## L1–L2 — English repository, English and German application

**L1: one vertical slice.** Follow the [worked example](photo-review-workspace.md#localization-implementation-decision).
Verify React, TypeScript, Vite and license compatibility before adding i18next
and react-i18next. Bundle paired JSON catalogs per feature. Start with common
actions, language choice, a map count and a recoverable error. Use typed keys
and named parameters, not string fragments or language branches in components.

- Initialize before first render in [desktop](../../frontend/src/main.tsx),
  [LAN](../../frontend/src/lan-main.tsx) and the style guide. Import only the
  namespaces used by each entry. Update document language, title, accessible
  names and search indexes without remounting the app.
- Offer System, English and Deutsch. Resolve explicit preference, supported
  system language, then English. Keep incomplete coverage visible in the
  migration inventory. Do not advertise complete support during the pilot.
- Extend [German formatting tests](../../frontend/tests/german-formatting.test.cjs)
  with explicit English cases. Test 0, 1, 2 and 12,345, regional locales,
  missing keys, mismatched placeholders, dates near midnight and restart.
  Keep capture days, coordinates, filenames, route IDs and sort keys stable.
  Replace fixed locale formatters feature by feature.

**L2: cross-process behavior.** Persist desktop choice per user outside the
library, available before [native startup](../../backend/desktop_main.py).
Use a small packaged catalog for native menus and startup failures. Test
changing ports and missing preferences. LAN clients choose independently.
Map stable error codes and parameters at the [API boundary](../../frontend/src/utils/api.ts),
including blocked-operation events; preserve structured conflicts and legacy
messages while migrating. Keep diagnostics distinct from user guidance.
Verify Windows and supported Ubuntu packages, native recovery without a
server, and two clients with different languages using one library.

**Exit:** Switching language preserves drafts, selection, focus and history.
Both builds work without Internet access. No translation fallback hides a
missing catalog entry in tests. Use the same paired English and German release notes for history, update notices and GitHub releases. Do not rewrite published German notes.

## M1–M2 — Map pilot

**M1: Find photos taken here.** Characterize [MapPage](../../frontend/src/components/map/MapPage.tsx)
before separating viewport, applied scope, explicit selection and return
history. Start with a large map, marker groups, place search and visible
filter state. Distinguish moving the map from applying a geographic filter.
Select a marker to see photos beside the map or in a compact replacement
view. Open the original and return to the same photo, marker and zoom.
No empty inspector or extra toolbar should occupy the resting map.

**M2: Find the second visit to the same place.** Compare a named Trips entry
with the existing mode switch. Make visits available at a place and trips
reachable without selecting a place. Keep repeated stops distinct. Synchronize
route, stop list and photo results. Show album and photobook actions only
with an explicit target. Preserve attribution, offline maps, projection and
marker hit areas. Keep print/export behavior separate from browsing.

**Exit:** Resize with a place menu open and photos selected in a fixed area.
Escape restores useful focus. Panning, changing style or switching locale
does not change the IDs sent to an album. Exercise [map review](../../frontend/tests/map-review-flow.cjs),
[repeat visits](../../frontend/tests/family-visits-flow.cjs), album and print
tests plus the journey fixture.

## P1–P2 — Settings pilot

**P1: Find a setting.** Separate section navigation and search from
[SettingsPage](../../frontend/src/components/settings/SettingsPage.tsx).
Use one searchable index; results replace rather than duplicate navigation.
Show the active section and subsection on direct entry. In compact mode,
return to the same query, scroll position and focus. Preserve existing links
and searchable terms. Group everyday preferences separately from maintenance.

**P2: Change a preference safely.** Align label, current value and control.
Keep appearance immediate, filename rules and cache limits explicitly saved.
Preview filename changes. Handle failed saves and leaving with a pending edit.
Separate restore from routine maintenance; identify target and consequences
before confirmation. Link to ongoing work in Activities rather than copying it.

**Exit:** Search, switch language during an edit, cancel restoration and
return without a write. Verify immediate changes still persist. Extend
[appearance](../../frontend/tests/appearance-settings-flow.cjs),
[ordering](../../frontend/tests/settings-order-flow.cjs) and
[restore](../../frontend/tests/settings-restore-flow.cjs) scenarios.

### P2 acceptance — Models and Search

Apply the [setup rules](../ui-guidelines.md#setup-background-work-and-cleanup)
to [first run](../../frontend/src/components/setup/InitialModelSetup.tsx),
[upgrade and preferences](../../frontend/src/components/setup/ModelMigration.tsx)
and [Settings search](../../frontend/src/components/settings/SettingsTasks.tsx).
Keep these paths in the Settings pilot rather than postponing them to U3.

| Starting point          | Task and expected result                                                                                                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh device            | Compare verified downloads, search only and deferral. Future automatic downloads are opt-in. No transfer on opening. Search only must not download face models. Photos remain accessible offline.                                                  |
| Existing library        | Show what is missing, not the full package total. Reuse verified files. Defer, reopen, start, hide and retry. A one-time upgrade must not opt in to future downloads. Keep disabled search modes off.                                              |
| Settings search         | Find automatic downloads without a direct URL. Choose manual only, return to the same query and restart. Verify no automatic request. Simulate a failed preference write: report what did and did not persist separately from the active transfer. |
| Partial or failed setup | Do not treat a failed status request as permission to download. Restore the relevant focus after retry or completion. Confirm an unavailable original does not look like a completed scan with no matches.                                         |
| Cleanup                 | Check readiness separately for face models and search data. Cancel each confirmation and verify no deletion request. Confirm separately and verify user archives and current data remain untouched.                                                |

Extend [model setup coverage](../../frontend/tests/model-setup-flow.cjs) with
compact keyboard paths and both locales. Preserve the existing direct-link
test as a separate case. Language changes and opening Settings must not reset
`automatic_model_downloads`, resubmit requests or replay dismissed setup.

## U1–U3 — Apply proven patterns across the app

Migrate one complete journey per change. Translate the affected help,
tooltips, errors and accessible names together with the visible controls.
Preserve existing behavior with focused tests before moving state or styles.

| Package                | Scope and implementation                                                                                                                                                                                                                   | Acceptance example                                                                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1 · Shell and media   | Align [layout](../../frontend/src/components/layout), sidebar, top bar, overflow menus, keyboard shortcuts and Back. Then migrate Photos, folders, search, filters, favorites, albums, gallery, original, comparison and photobook output. | Start in a filtered album, select photos, compare, cancel export and return. Source, active photo, checked IDs and scroll anchor remain distinct. Check [navigation](../../frontend/tests/workspace-navigation-flow.cjs) and [album drafts](../../frontend/tests/album-draft-annotations-flow.cjs). |
| U2 · People and review | Align directory, profiles, suggestions, unnamed faces, groups, correction, archive and import review. Keep evidence visible and place assignment at the active face.                                                                       | Review one face and a subset while new results arrive. No implicit expansion, reassignment or rejection. Verify undo and [compact review](../../frontend/tests/compact-review-flow.cjs) plus [original assignment](../../frontend/tests/face-original-assignment-flow.cjs).                         |
| U3 · Supporting paths  | Cover onboarding, model setup, import sources, background work, file renaming, shared libraries, LAN invitations, updates, help, secondary menus and optional appearances.                                                                 | Restore context after interruption. Distinguish a busy task from an error and an empty result. Check rename preview, offline recovery, [help tour](../../frontend/tests/help-tour-flow.cjs) and [LAN](../../frontend/tests/lan-browser-flow.cjs).                                                   |

For each migration, compare with a previously migrated sibling. Do not copy
desktop-only tools into LAN or broaden permissions for visual consistency.
Track gaps against D1 until every entry has evidence or an explicit reason
why it does not apply to a particular client.

**Cross-workspace checks for the current model generation:**

- **U1 → U3:** In [visual search](../../frontend/tests/visual-search-flow.cjs),
  test image and text search independently. Pause and resume the shared job
  from [Activities](../../frontend/src/components/import/PhotoIndexActivity.tsx).
  Preserve the selected source and filters; show partial coverage without
  presenting a second queue or silently enabling the other mode.
- **U2:** After [manual marking](../screenshots/manual-face-marking.webp),
  distinguish a saved name and box from a pending or ambiguous comparison.
  Edit again while processing; stale results must not undo the newer decision.
  Exercise [manual faces](../../frontend/tests/manual-face-flow.cjs) and
  [assignment review](../../frontend/tests/assignment-review-flow.cjs).
- **U3 → R1:** Verify the same language and state descriptions in
  [help](../../frontend/src/components/shared/helpTopics.ts), Settings and
  Activities. Check the packaged restart offline using prepared fixtures,
  not real user libraries or an implicit model download.

## T1–T2 — Faster feedback without losing coverage

**T1: measure first.** A previous local run spent about 294 seconds in 1,857
backend tests. This is one observation, not a benchmark or proof of a bottleneck
inside a particular test. Add named stages, elapsed time, progress and an
opt-in slow-test report to [the full check](../../scripts/check-all.sh) and
[backend runner](../../scripts/check-backend.sh). Record environment, test
counts and median wall time over comparable runs before and after each change.
Distinguish startup or sandbox failures from slow test execution.

**T2: optimize in independent steps.**

1. Keep text-only checks fast. For development, map changed files to focused
   test modules and browser flows. Show the selection and provide an explicit
   full-run option. Unknown or shared dependencies must not silently skip tests.
2. Run independent backend and frontend groups concurrently only after checking
   CPU, memory, temporary directories and generated outputs. Preserve separate
   logs, failure status, cancellation and cleanup. Keep sequential execution as
   a fallback. Do not reduce randomized cases to improve reported time.
3. Reuse browser server startup where safe, resetting data, locale and selection
   between cases. Avoid shared mutable libraries between parallel tests.
4. Reuse a full pass only for identical inputs and environment. If automating
   reuse, include uncommitted inputs, lockfiles, runtime versions and relevant
   flags; invalidate on uncertainty, failure or interruption. Compare cached
   and clean results, including a deliberately failing test.

**Exit:** Show elapsed time and identical coverage on a clean run, a repeat,
a small change and a failure. Keep only changes with measurable benefit.
The full gate is still required for completed implementation and before push.
Browser workflows and native checks are separate from that gate.

## R1 — Evidence and rollout

Use one English README with English screenshots, captions and links. Keep existing image paths stable. Reproduce affected desktop and compact scenes via the [capture guide](../screenshots/maintenance.md); check that the content, controls and operation match the text. Verify the German UI separately on the same fixtures, without maintaining a translated handbook or duplicate screenshots. The release histories are the exception: maintain both languages in the same change.

Use the [PR template](../../.github/PULL_REQUEST_TEMPLATE.md) for each delivery.
Link the relevant ID, task, changed behavior, remaining uncertainty and
evidence in existing sections. Do not turn the entire roadmap into a checklist
on every PR.

- **Internal only:** planning, skills, tooling or behavior-preserving refactors.
  No in-app changelog entry. For text-only work check changed text, links and
  skill metadata; do not run the app suite for that editing step.
- **Visible or mixed:** choose the user-visible classification. Describe only
  the observable outcome in English and German under Unreleased. Keep technical work in
  Developer Notes. Check the README, [screenshot guide](../screenshots/maintenance.md)
  and in-app help. Write repository material in English, preserve localized
  examples and existing anchors. Do not bump the version here.
- **Visual evidence:** compare the same public fixture, zoom and tile density
  at 1366 × 768, 1920 × 1080 and 390 × 844. Include the open tool and return
  path, both themes and languages, custom accent, keyboard, reduced motion,
  long text, 200% zoom and short windows where affected. Note untested states.
  Use [browser checks](../../scripts/check-ui.sh) and the extra
  `UI_SMOKE_JOURNEY_ONLY=1` run for journey changes. Verify relevant packaged
  workflows on Windows and supported Ubuntu releases.
- **Recovery:** if a migrated control breaks an existing path, revert the
  affected slice while preserving stable data and API contracts. Stop rollout
  for lost work, incorrect write targets or inaccessible primary actions.
  Retest the original task and a sibling before expanding the pattern.

**Ongoing feature rule:** Start with the [task template](../information-architecture.md#schablone-für-änderungen-und-abnahme).
Try an existing entry before adding a menu. Define ownership, cancellation,
empty/error behavior and both languages. Test the new path and the old path
for someone ignoring the feature. Promote repeated, verified patterns into
the style guide. Review the [release templates](../../.agents/skills/release-cut/assets)
for consistency during release preparation, not as a second feature gate.

### Combined branch follow-up

U2 and U3 now include [trip review and compact sharing](../reviews/ui-redesign-2026-12.md#integrated-review). Keep the existing map and settings entry points. The next acceptance work is native assistive technology and the [installed network matrix](../reviews/lan-platform-validation.md#validation-and-release-checks).
