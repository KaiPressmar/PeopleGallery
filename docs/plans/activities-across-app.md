<a id="aktivitäten-durch-die-ganze-anwendung"></a>

# Activities across the application

Anyone waiting on PeopleGallery should be able to tell what is happening, why it is waiting, what is already usable, and where to go next. The activity panel and the workspace must agree. Neither should take the user away from a photo or an unfinished decision.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/activities-across-app.md)

<a id="recherche-was-face-manager-übernimmt--und-was-nicht"></a>
<a id="1-was-heute-fehlt"></a>

## Research and baseline

The [map and activity plan](photo-map-and-activities.md) and [background work design](background-work-and-photo-search.md) describe the underlying work. Comparable photo applications separate local availability from sync progress; platform and accessibility guidance favors meaningful status text, stable layouts and messages announced without moving focus. Adopt those behaviors, not another application’s visual design.

In the recorded running-app walkthrough, import progressed from 54% to 81% while grouping waited. Generic “working” messages did not explain which operation was blocking review or which earlier results were usable. A finished calculation is not the same as a published, usable result.

<a id="2-verbindliches-ux-muster"></a>

## What to show for each state

| State                      | In the workspace and activity panel                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Brief fetch                | Acknowledge the action immediately. Do not flash a spinner or clear usable content.                                                                                |
| Loading with no data       | After a short delay, reserve geometry and name the work. Use determinate progress only for a trustworthy total.                                                    |
| Refresh or partial results | Keep the last valid result visible, say what is still being prepared, and allow work on the verified subset. An empty partial result must not claim completion.    |
| Waiting or paused          | Identify the real prerequisite, unavailable source or user pause. Show the blocking task only when an accurate link is available. Waiting is not active animation. |
| Failure or stale state     | Explain what failed and what was preserved. Offer a specific retry or repair. Never present stale evidence as writable.                                            |
| Completion                 | Link to the result in its correct scope. Avoid duplicate announcements and unsolicited navigation.                                                                 |

<a id="3-ladeanzeigen-die-erklären-statt-nur-zu-drehen"></a>
<a id="bewegung-dieselbe-formensprache-in-fachansicht-und-aktivitäten"></a>
<a id="proaktive-ui-am-richtigen-ort-zum-richtigen-zeitpunkt"></a>

## Loading, motion and contextual notices

Use restrained placeholders that match the eventual photo, crop, list or map footprint. A progress indicator belongs beside the work it represents; local view loads should not become durable global jobs. Long-running background jobs can lead to Activities. Keep a spinner out of an already-rendered evidence surface. Distinguish an unavailable thumbnail from endlessly loading content.

Use the same motion vocabulary in rows and workspaces, honor reduced motion and stop animation when nothing advances. A screen reader must receive a meaningful phase change without announcing every percentage. Reserve space to avoid layout shifts. A proactive notice belongs near the next available action; suppress it while Activities is open, when its result is irrelevant, or after the user dismisses it. Never autofocus the notice or submit a currently selected decision.

<a id="4-abdeckung-nach-arbeitsablauf"></a>

## Workflow coverage

Cover folder scan/import, post-import processing, grouping, group/person suggestions, possible mistakes, photo and content searches, model setup, previews, shared sync, maintenance and restore. Hand off from an import to **that import’s** committed photos or faces; from person work to that person’s review. Photo indexes must report incomplete coverage and a paused/unavailable reason. A disconnected source should lead to its actual folder or a safe overview, not an unrelated folder with a similar name.

<a id="5-status-und-links-technisch-vereinheitlichen"></a>

## A common status and navigation contract

Use adapters for existing jobs, not a second job engine. Normalize stable IDs, scope/library identity, phase, determinate or indeterminate progress, wait reason, result availability, timestamps, capabilities and validated destination. Local and global views read the same source. Distinguish whether computation is running from whether results have been published; neither a stale snapshot nor a generic event implies a new result.

Load a snapshot and then reconcile scoped events. Reject late snapshots, ignore the wrong generation and re-read on reconnect. Deduplicate announcements. Opening a task from its workspace should identify the correct row; opening its result should restore the actual task scope. Preserve Back navigation, Escape and focus return. Read-only, disconnected and replaced libraries cannot offer writable controls or stale destinations.

<a id="6-aktivitäten-popup-vom-langen-stapel-zur-schnellübersicht"></a>
<a id="aufbau-und-visuelle-prioritäten"></a>

## Activity panel: priority and controls

Keep a fixed heading and a truthful summary. Show action-required issues first, current work second, then a short recent-history disclosure. Prefer one readable row per task: name, phase or blocker, meaningful progress and the applicable action. Keep pause, resume, stop, retry and deletion semantically distinct. Destructive controls need explicit scope; clearing history does not delete imported photos. Move diagnostics and secondary detail behind disclosure, not the essential corrective action.

Use the available panel height; do not stack large detail cards above current work or let the expanded panel obscure its trigger. Compact layouts need the same actions, keyboard order, accessible names and stable focus as wide ones. See the [activity overview](../screenshots/activities.webp) and [index examples](../screenshots/photo-index-activities.webp).

<a id="7-modell-download-prüfung-und-installation"></a>

## Model downloads, verification and installation

Distinguish preparing, downloading (bytes and trustworthy total where available), verifying, installing, ready, failed and cancelled. Reaching 100% transferred is not installation success. The setup page, activity row and settings destination must report the same package/version and transition. A verified previous package remains usable on failed replacement. Link to the affected model controls, not a generic status page.

<a id="8-zweiter-rundgang-aktionen-die-sonst-durchs-raster-fallen"></a>

## Other operations

Brief clipboard, UI preference and local editing actions generally need inline feedback, not history entries. Durable exports, cleanup, restores, shared decisions and photo-book work need a reproducible status or result, correct scope and a recovery path. Preserve the user’s draft when a related operation fails. Do not invent a completion notification for an operation that offers no durable result.

<a id="9-umsetzungsreihenfolge-und-abnahme"></a>

## Rollout and acceptance

Start with actual blockers and result publication, then connect local/global destinations and simplify the panel. Validate two simultaneous tasks, reconnect, failure/retry, cancellation, hidden windows, reduced motion, narrow windows and focus return. Compare fast fetch, multi-second fetch, partial background work and interruption on representative and weaker hardware. Measure first usable view, duplicated notices, visible layout shifts and interaction under import; use synthetic libraries and local measurements, not private-library telemetry.

The recorded Chromium runs covered activity notices, batch suggestions and import review in a separate synthetic library. They do not prove native window or screen-reader behavior. Extend [activity browser flows](../../frontend/tests/activity-notice-flow.cjs), [worker checks](../../backend/tests/test_person_suggestion_worker.py) and [event ordering tests](../../backend/tests/test_events.py); distinguish planned acceptance from checks actually run.
