# Photo workspace integration review

Baseline: develop `ecd2646`, verified downloads only. Public fixture: 155 photos,
123 faces, 56 groups. Reproduce with `README_SCREENSHOTS_ONLY=photo-map,photo-map-compact,photo-library,settings,settings-compact,settings-tasks ./scripts/readme-screenshots.sh`.
Use the same library, grouping and density before and after. The
[delivery plan](../plans/ui-implementation.md) defines the wider acceptance
matrix. Browser evidence is not a usability study or package certification.

## Task inventory and decisions

| Area and priority            | Entry → useful result and return                                                                                       | Observations, choice and evidence                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Map · high                   | Open Map → select a marker → open a photo → return to its place. Pin an area before moving to keep its scope.          | The baseline kept results and actions on screen before the user chose a destination. Styling that rail more quietly would still cost map width. Use [the full map](../screenshots/photo-map-overview.webp) at rest, [contextual results](../screenshots/photo-map.webp) for an album and [replacement results](../screenshots/photo-map-compact-photos.webp) at narrow widths. |
| Trips · high                 | Open Trips directly, or use Visits at a place; select the second stop, not every photo at that location.               | Keep Timeline for chronology, not as the only entrance to trip discovery. Compare [wide](../screenshots/photo-map-selected-journey.webp) and [compact](../screenshots/photo-map-selected-journey-compact.webp). Family visits, journey, map review and mobile PNG scenarios exercised separately.                                                                              |
| Settings · high              | Search for model downloads → open the result → return to the query. Cancel a restore, retry a failed preference write. | Filtering the existing section list alone left deep targets unclear. [Search replaces navigation](../screenshots/settings-find.webp); [compact mode](../screenshots/settings-compact.webp) separates navigation and content. Immediate appearance and explicitly saved edits retain different behavior.                                                                        |
| Setup and recovery · high    | Choose features or defer, then reopen updates from the toolbar.                                                        | A fixed upgrade notice covered photos. [First run](../screenshots/model-setup-compact.webp) and [upgrade](../screenshots/model-upgrade-compact.webp) now have distinct entry points. Opening an upgrade does not write policy. Restore cancellation, disabled searches and retry were exercised.                                                                               |
| Photos and albums · high     | Filter → select photos → open original or album → return.                                                              | Preserve the [photo grid](../screenshots/photo-library.webp), not a permanent tool panel. History, saved filters, album edits, viewer refresh, missing originals, keyboard focus and compact navigation exercised.                                                                                                                                                             |
| People · high                | Directory → profile or review → inspect evidence → assign a subset.                                                    | Show the affected crops at the decision. Directory, inbox and assignment checks included stale results, keyboard and archive paths. Manual face editing and correction passed the focused browser checks.                                                                                                                                                                      |
| Supporting surfaces · medium | Folder → import → Activities; filenames → preview → apply. Help → topic → return.                                      | Localized primary paths, guided help and shortcuts. Discovery, retry, keyboard and verified relinking passed; no full rename retest. Shared folders, archive repair, secondary activities and media tools now use localized labels. Server diagnostics may still use the server language.                                                                                      |
| LAN and desktop · high       | Pair two clients, change one language, revoke one session; reopen the desktop with a saved preference.                 | Two simultaneous DE/EN Chromium clients passed pairing, favorite, revocation and stop. Native preference and startup tests are not installed Windows or Ubuntu checks.                                                                                                                                                                                                         |

Desktop photos and settings use 1440 × 900, map entry 1366 × 768, compact
photos and setup 390 × 844. Selected journeys also use 1024 × 768. Focus,
reduced motion and zoom were sampled, not exhaustively crossed with every
locale, theme and screen. The full 1920 × 1080 matrix and independent
first-time user observation remain open.

## Bilingual integration follow-up

With the public fixture, the appearance check exercised language persistence,
unsaved accent changes, help and release history. Manual face editing, face
correction and visual search passed in Chromium. Both release catalogs cover
the same versions and categories. The English README links to 124 English UI
captures. These captures document the workflows, not exhaustive verification
of every translation. Installed Windows and Ubuntu builds remain unverified.

## Skill sources and probe review

These are project-local, manually pinned text adaptations, not remotely
executed plugins. The source links are the update record, not generated
installer hashes. Keep upstream licenses and notices alongside each skill.
Only the cognitive-load rubric is included from Impeccable; no launcher,
network detection, hooks or external design files. The other descriptions
are scoped as optional second opinions. Vercel's bundled rule snapshot has
its own source revision and SHA-256 inside the skill.

- [Impeccable](https://github.com/pbakaus/impeccable/tree/a80f04681feabc9dc5da8b0658a6abe35dc14d3d/.agents/skills/impeccable) · `a80f04681fea` · Apache-2.0
- [Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines) · `18e8440f8e9e` · MIT
- [Frontend Design](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design) · `719bc4d77075` · Apache-2.0
- [Design System Patterns](https://github.com/wshobson/agents/tree/6bd882757248cbe78282d8625b61fec169bf3045/plugins/ui-design/skills/design-system-patterns) · `6bd882757248` · MIT

| Probe                     | Local decision                                                                       | Added check or rejected suggestion                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Second visit              | Keep stop identity independent from place.                                           | Impeccable: count mode choices before showing photos. Add a direct Trips action, not another wizard.                   |
| Compact map               | Keep fixed bounds and checked IDs distinct.                                          | Vercel: test focus on Escape after resize, not just button placement.                                                  |
| Appearance vs filenames   | Show value beside label; preserve pending edits.                                     | Frontend Design: compare regrouping to visual restyling. Reject a separate identity or decorative typography.          |
| Weekend filter            | Extend existing date filters and show a removable condition, including zero matches. | No external skill needed. This is a design probe, not a feature request.                                               |
| Gallery and profile menus | Align keyboard behavior, not write targets.                                          | Design System Patterns: share the popover and focus handling, not a global selection store or another token framework. |
| Screenshot only           | Report visible occlusion and uncertainty.                                            | Static checks cannot prove comprehension or safe writes. No source changes during review.                              |
| Handbook typo             | Check the changed text only.                                                         | Do not invoke design helpers, installers or application tests.                                                         |

This is a qualitative integration review, not a blind before/after score.
Use one relevant reference, not four mandatory passes. On upgrade, inspect
the source diff and repeat affected probes. Restore the last reviewed text
if task scope, keyboard access or local operation regresses.

## Validation cost

The full gate reports elapsed stages and overlaps isolated backend checks
with code quality, frontend tests and builds. Backend modules run in isolated groups except for the machine-wide decoder leak check. During UI work, use `./scripts/check-all.sh --frontend` to skip unrelated backend and packaging checks. Use `CHECK_SERIAL=1` for constrained hosts.
For a focused UI change, select the named flows via `UI_SMOKE_ONLY`; they
share the fixture startup. An installed legacy model pack caused the first randomized case to wait 120 seconds for ineligible faces. With a disposable home the same seed passed in about two seconds. Keep both the library and user profile isolated. No CI workflow, persistent test cache, random
case reduction or repeated timing benchmark was introduced for develop.
