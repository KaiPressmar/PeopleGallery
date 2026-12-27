<a id="aufgabensteuerung-und-lokale-fotosuche"></a>

# Background work and local photo search

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/background-work-and-photo-search.md)

<a id="github-issues-und-geprüfter-umfang"></a>

## Scope and related issues

The reviewed design separates visual and semantic indexes. Both check the active library and model, label partial coverage, and support reversible acceleration. The issue review distinguished work delivered together from unrelated work:

- [#196](https://github.com/KaiPressmar/PeopleGallery/issues/196): installer handoff blocks new changes and waits for indexing; the Ubuntu terminal error still needs reproduction and terminal output.
- [#197](https://github.com/KaiPressmar/PeopleGallery/issues/197): published suggestions stay usable during recomputation; acceptance still checks for stale evidence.
- [#198](https://github.com/KaiPressmar/PeopleGallery/issues/198): the import notice must not cover the activity panel.
- [#199](https://github.com/KaiPressmar/PeopleGallery/issues/199): distinguish hardware not yet tested from failure. The reported Ubuntu package behavior requires a target-device test.
- [#200](https://github.com/KaiPressmar/PeopleGallery/issues/200), [#201](https://github.com/KaiPressmar/PeopleGallery/issues/201) and [#202](https://github.com/KaiPressmar/PeopleGallery/issues/202) track full name selection, per-person batch suggestions and map/zoom controls separately.

<a id="erster-produktiver-schritt"></a>

## Initial implementation

MobileNetV2 retained its index. Optional SigLIP 2 INT8 stores separate per-photo progress. An early preview used a separately supplied, locally verified ZIP. Photos stay local. While preparation runs, return available matches with their coverage. Restore coordinates reads from both indexes.

In the first version, automatic mode admitted one speculative photo; a temporary fast mode admitted up to four CPU inference slots, one ONNX thread each. Ending acceleration, finishing the job, restoring the library or quitting released the temporary budget. Do not treat this historical four-slot limit as the later scheduler policy.

<a id="app-weite-steuerung"></a>

## Application-wide scheduling

Interactive reads and visible previews take priority. Background work shares CPU, GPU, memory and file-access budgets across both indexes, import, grouping, suggestions, locations, folder inventory, path checks, previews and local shared-folder assistance. Visible previews retain a separate bounded queue. Network share access retains interruptible helpers.

Pause imports at safe per-image checkpoints and release the worker. Preserve committed photos, review decisions and warnings. Plan regrouping and repairs outside write transactions, then recheck library identity and revision just before commit. Installer/restore handoff blocks new readers, drains active work, and records a durable pointer to a verified recovery backup. Keep both marker and backup if recovery fails. Shutdown signals all workers against a common deadline; a blocked OS call may return later.

`GET /api/photo-work/metrics` exposes in-memory sample counts and p95 handler, file queue/execution, transaction wait and commit latencies, without paths or people.

<a id="lastprüfung"></a>

## Recorded load test

One Linux run indexed 2,400 public sample photos with both real models in about 228 seconds in fast mode. It queried 20 previews, 20 maps and 20 album actions in parallel workflows before and during indexing. Partial results for „Ein Zug“ appeared after 104 indexed photos; the first five final matches showed trains.

| Handler p95 | Before indexing | Combined baseline and load samples |
| ----------- | --------------: | ---------------------------------: |
| Preview     |         50.0 ms |                            70.2 ms |
| Map         |         28.0 ms |                            28.0 ms |
| Album       |         16.9 ms |                            24.4 ms |

These are comparison measurements, not guaranteed response times or Windows evidence.

<a id="datenträger-und-ältere-bibliotheken"></a>

## Removable storage and old libraries

Check registered folders outside HTTP requests even when their automatic inventory is off. Group warnings by known mount point, retry on a bounded schedule and support explicit recheck or relink. A path merely existing does not prove a disk has returned: verify its mount and, when folder identity changed, verify original bytes. Treat unmounted sources as temporarily unavailable. Cached previews and accessible secondary copies remain usable. Drop stale results after a library switch.

Backfill missing timestamps, dimensions and fingerprints only from verifiable originals. Keep assignments, albums and existing values. A legacy row without a hash needs verifiable stored file identity; leave conflicting photo IDs for review. Rebuild invalid enabled-index entries, archive corrupt index files separately, respect disabled/paused states and regenerate previews within the cache limit.

<a id="modellverteilung"></a>

## Model distribution

The optional version-pinned SigLIP 2 INT8 ZIP is a separate release asset. Download only on explicit selection; verify the ZIP and its members before publishing it locally. Repair uses the same verified download and must not destroy an intact installation. See [model assets and checksum](../../model-assets/README.md).

<a id="ausbau-und-unabhängige-prüfung"></a>

## Subsequent implementation and verification

The later accelerated scheduler derives **at most twelve** concurrent photo tasks from available memory, CPU affinity and container limits. It still yields to interaction. Bounded scans now process entries past the former 50,000-photo limit without replacing valid vectors. Test search duration, low-disk release, restart after a library switch and large returning folders. Feed returning photos to index and preview workers in bounded, advancing ID batches.
