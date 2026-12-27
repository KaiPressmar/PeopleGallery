# Incremental application refactoring

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/app-refactoring.md)

**December 2026.** Preserve desktop and browser behavior as responsibilities move into smaller modules. Start with the [backend review](../reviews/backend-architecture-2026-12.md). Keep FastAPI, local SQLite/WAL, React, TypeScript and Vite. Do not mix ranking, grouping, thresholds, permissions or product decisions into structural changes.

### Integration order

1. Reproduce cancellation, restart and library replacement before moving import code. Release only analysis capacity actually acquired.
2. Keep library identity independent from suggestions. Separate connection creation, schema steps and recovery. The [restore service](../../backend/services/library_restore.py) owns the use case; application lifespan owns the task. [Worker startup](../../backend/services/library_worker_start.py) handles waits and locks. This is not yet a per-instance worker registry.
3. Separate reference data, scoring, publication, pagination and acceptance. Share geometry and embedding compatibility checks. Revalidate library identity and selection before writing.
4. Keep [App](../../frontend/src/App.tsx) focused on composition. Use existing navigation state. Separate help, release controls and transport without changing API errors or events.
5. Connect activity reporting vertically, keeping durable jobs separate from estimates. [PR 328](https://github.com/KaiPressmar/PeopleGallery/pull/328) introduced person review and model transfer indicators.
6. Share photo selection contracts, not view layouts. Isolate preparation, photo commit and cleanup. For shared libraries keep comparison, plan, revision checks, application and recovery distinct.
7. Follow the [UI roadmap](app-design-and-layout.md) for map and settings. Preserve selection, focus, drafts and history in both languages.

### Evidence and rollback

Compare cold and warm starts, p50/p95, decode and SQL counts, and memory with identical libraries. Compare route paths, payloads, headers, errors and event order. Check upgrades on a copy, including reopening after failure. Verify affected native bridges on their actual platforms. Keep each change reversible; restore a backup rather than implicitly downgrading a schema. Record technical results in PR developer notes and only visible outcomes in both changelogs.

<a id="face-manager-schrittweise-refaktorieren"></a>
<a id="ziele-und-grenzen"></a>
<a id="abhängigkeiten-und-integrationsreihenfolge"></a>
<a id="umsetzungsstand-der-bibliotheksgrenze"></a>
<a id="auslieferbare-arbeitspakete"></a>
<a id="zielgrenzen-in-frontend-und-backend"></a>
<a id="messung-tests-und-rückweg"></a>
