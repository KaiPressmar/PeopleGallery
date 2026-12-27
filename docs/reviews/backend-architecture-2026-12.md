<a id="face-manager-backend-review-und-refactoring-plan"></a>

# Backend architecture review and refactoring plan

December 21, 2026. Baseline: `develop` at `dd662d1`; local and parallel work was evaluated separately. File and line references describe that checkout. This review concerns backend ownership and readability.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/backend-architecture-2026-12.md)

[app-refactoring.md](../plans/app-refactoring.md).

<a id="entscheidung"></a>

## Decision

Keep FastAPI, SQLite and the desktop deployment. Build a modular monolith in which a reader can follow a request from router to domain rule to transaction. First capture behavior, then isolate active-library identity and database access, pilot the split on person suggestions, and only then restructure runtime, routers and larger domains.

<a id="methode-und-befunde"></a>

## Method and findings

Static inventory and AST parsing covered all 157 tracked non-test Python files (58,735 physical lines); 160 test files were also inventoried. Twenty-six production modules imported storage, including 52 private-symbol references; 18 imported person suggestions. The problem is shared ownership, not size alone: identity, cache invalidation, recovery, jobs and transactions cross unrelated features. Preserve numbered migrations and pre-backups, manual decisions and undo, embedding-space checks, short locks and the existing yield/event mechanisms.

<details>
<summary>Evidence and references</summary>

[clustering_profile.py:79](../../backend/services/clustering_profile.py#L79) · [storage.py:41](../../backend/services/storage.py#L41) · [app.py:382](../../backend/app.py#L382) · [app.py:1456](../../backend/app.py#L1456) · [library.py:43](../../backend/api/library.py#L43) · [schema.py:320](../../backend/db/schema.py#L320) · [migrations.py:311](../../backend/db/migrations.py#L311) · [app.py:2623](../../backend/app.py#L2623) · [pipeline.py:185](../../backend/services/pipeline.py#L185) · [pipeline.py:1058](../../backend/services/pipeline.py#L1058) · [import_queue.py:954](../../backend/services/import_queue.py#L954) · [person_suggestions.py:48](../../backend/services/person_suggestions.py#L48) · [events.py:195](../../backend/services/events.py#L195) · [favorites.py:15](../../backend/services/favorites.py#L15) · [media_revision.py:47](../../backend/services/media_revision.py#L47) · [face_action_history.py:733](../../backend/services/face_action_history.py#L733) · [reclustering.py:21](../../backend/services/reclustering.py#L21) · [storage.py:2065](../../backend/services/storage.py#L2065) · [reclustering.py:227](../../backend/services/reclustering.py#L227) · [suggestions.py:55](../../backend/api/suggestions.py#L55) · [import_queue.py:388](../../backend/services/import_queue.py#L388) · [app.py:2206](../../backend/app.py#L2206) · [pipeline.py:607](../../backend/services/pipeline.py#L607) · [import_queue.py:1183](../../backend/services/import_queue.py#L1183) · [import_queue.py:1988](../../backend/services/import_queue.py#L1988) · [assignment_review.py:461](../../backend/services/assignment_review.py#L461) · [person_face_scoring.py:1190](../../backend/services/person_face_scoring.py#L1190) · [clustering.py:656](../../backend/models/clustering.py#L656) · [image_listing.py:122](../../backend/services/image_listing.py#L122) · [image_timeline.py:26](../../backend/services/image_timeline.py#L26) · [geo_query.py:20](../../backend/services/geo_query.py#L20) · [preview_requests.py:24](../../backend/services/preview_requests.py#L24) · [visual_search.py:293](../../backend/services/visual_search.py#L293) · [face_model.py:440](../../backend/models/face_model.py#L440) · [visual_model.py:102](../../backend/models/visual_model.py#L102) · [semantic_model.py:370](../../backend/models/semantic_model.py#L370) · [filename_rename.py:877](../../backend/services/filename_rename.py#L877) · [filename_rename.py:1119](../../backend/services/filename_rename.py#L1119) · [shared_sync_preview.py:1043](../../backend/services/shared_sync_preview.py#L1043) · [desktop_main.py](../../backend/desktop_main.py) · [desktop_runtime.py](../../backend/desktop_runtime.py) · [update_manager.py:619](../../backend/services/update_manager.py#L619) · [lan_access.py:591](../../backend/lan_access.py#L591) · [lan_transport.py:265](../../backend/lan_transport.py#L265) · [background_pass.py:15](../../backend/services/background_pass.py#L15) · [events.py:131](../../backend/services/events.py#L131) · [album_export.py:68](../../backend/services/album_export.py#L68) · [architecture-hardening.md:169](../../docs/plans/architecture-hardening.md#L169).

</details>

<a id="vertiefung-personenvorschläge"></a>

## Deep dive: person suggestions

Separate epoch ownership, query inputs, reference evidence, numerical scoring, publication, keyset pagination and accept/reject/recheck commands, but keep the same external behavior. Separate database access from comparison results rather than hiding them behind a generic helper. A stale token or changed reference must still prevent an invalid assignment; manual corrections remain authoritative.

<details>
<summary>Evidence and references</summary>

[person_suggestions.py:230](../../backend/services/person_suggestions.py#L230) · [suggestion_inputs.py:67](../../backend/services/suggestion_inputs.py#L67) · [person_suggestions.py:125](../../backend/services/person_suggestions.py#L125) · [person_suggestions.py:297](../../backend/services/person_suggestions.py#L297) · [person_suggestions.py:432](../../backend/services/person_suggestions.py#L432) · [person_suggestions.py:610](../../backend/services/person_suggestions.py#L610) · [person_suggestions.py:687](../../backend/services/person_suggestions.py#L687) · [person_suggestions.py:854](../../backend/services/person_suggestions.py#L854) · [person_suggestions.py:1115](../../backend/services/person_suggestions.py#L1115).

</details>

<a id="zielstruktur-und-stil"></a>

## Target structure and coding style

Group routers, services and storage by domain; keep the actual dependency graph acyclic. Use small functions for pure calculations, named value types for results and classes where an object owns sessions, caches or worker lifetime. Keep transaction boundaries explicit and reuse truly identical contracts, not merely similar code. No wholesale file move.

[storage.py:129](../../backend/services/storage.py#L129) · [app.py:1456](../../backend/app.py#L1456) · [autocluster_queue.py:1](../../backend/services/autocluster_queue.py#L1).

<a id="internetrecherche-was-passt-zum-desktop-stack"></a>

## External guidance relevant to this desktop stack

FastAPI routers, lifespan and dependency overrides support small application-owned dependencies. SQLite WAL permits concurrent reads but does not make long write transactions safe. Response models are needed for meaningful API contracts. Use bounded inference and provider-aware thread budgets; web-scale service templates are not a reason to introduce distributed infrastructure in a desktop app.

<details>
<summary>Evidence and references</summary>

[Larger applications](https://fastapi.tiangolo.com/tutorial/bigger-applications/) · [Lifespan](https://fastapi.tiangolo.com/advanced/lifespan/) · [Dependency overrides](https://fastapi.tiangolo.com/advanced/testing-dependencies/) · [Response Models](https://fastapi.tiangolo.com/tutorial/response-model/) · [Official full-stack template](https://github.com/fastapi/full-stack-fastapi-template) · [Transactions](https://www.sqlite.org/lang_transaction.html) · [WAL](https://www.sqlite.org/wal.html) · [sqlite3](https://docs.python.org/3.10/library/sqlite3.html#using-the-connection-as-a-context-manager) · [PEP 8](https://peps.python.org/pep-0008/) · [Protocol](https://docs.python.org/3.10/library/typing.html#typing.Protocol) · [Thread management](https://onnxruntime.ai/docs/performance/tune-performance/threading.html) · [Architecture](https://docs.immich.app/developer/architecture/#machine-learning).

</details>

<a id="abgleich-mit-den-beiden-parallel-arbeitenden-agenten"></a>

## Compatibility with parallel work

Compare the merged state of Connected Workspaces and SigLIP download/licensing before extracting shared contracts. In particular, reconcile suggestion state and tokens, runtime/worker ownership and model/search boundaries. The review did not edit or merge either implementation.

[Connected Workspaces](https://github.com/KaiPressmar/face-manager/pull/328) · [SigLIP download and licenses](https://github.com/KaiPressmar/face-manager/pull/329) · [activities-across-app.md](../plans/activities-across-app.md).

<a id="umsetzung-in-kleinen-prs"></a>

## Delivery in small pull requests

Capture route/method, JSON, error, header and event contracts first. Extract library identity and DB/recovery separately; verify stale tokens fail after a library swap but not ordinary edits. Pilot suggestion reads/cursors, evidence/publication and decisions as distinct changes. Then isolate import permits and shutdown, build an app factory and move routers incrementally. Split storage, jobs/search and shared sync only after each preceding boundary is verified. For each stage check retry, concurrent changes, crash recovery and existing IDs/order. Test old and future schema versions, restore, fresh application instances and native/SMB behavior when affected. Completion means an engineer can trace suggestion acceptance, import and restore to their owning transactions without chasing foreign global state.

<a id="gemessene-ausgangsbasis"></a>

## Measured baseline

131 focused tests passed. The Linux backend gate ran 1,772 tests with one skipped and no failures; dependency and compile checks passed. These results belong to the baseline checkout, not a later merge. No browser, Windows, GPU or SMB interoperability tests were run for this architecture review.
