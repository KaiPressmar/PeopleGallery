<a id="architektur-review-face-manager-im-vergleich-mit-einer-neuplanung"></a>

# Architecture review: Face Manager versus a clean-sheet design

December 9, 2026. Baseline v0.27.0 (`1086a06`). One reviewer received only a product brief and proposed a design without seeing the implementation. A separate comparison then examined the actual code. The final code-check addendum corrects several initial findings. This is a historical review, not a description of today’s architecture or licensing.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/architecture-greenfield-2026-12.md)

<a id="1-umfang-und-konzept"></a>

## 1. Scope and product brief

Evaluate a privacy-oriented, offline desktop photo manager for Windows 11 and Ubuntu LTS that can also serve a limited home-network client.

<a id="produktidee"></a>

### Product purpose

Run face detection, similarity and content search locally. Organize photos in place on internal, removable and network drives. People must be able to inspect, correct and undo decisions without losing originals. The original brief targeted nontechnical German-speaking households and a small maintenance team.

<a id="akteure"></a>

### Actors

The main user works on desktop with mouse, keyboard or touch. A secondary home-network browser can view photos and change favorites. Other household installations may exchange assignments via the SMB developer preview.

### Use cases

The brief covers import and recovery, photo browsing and search, face grouping and review, location timelines and printable photobooks, filename operations, maintenance and limited multi-device access. Interrupted work and manual corrections matter as much as the happy path.

<a id="nichtfunktionale-anforderungen"></a>

### Nonfunctional requirements

Offline privacy, recoverability, responsive foreground work during imports, accessible controls, large-library performance and maintainability are design requirements. A replacement must demonstrate equivalent behavior on both desktop platforms.

<a id="2-heutige-architektur-ist"></a>

## 2. Architecture at the review baseline

The desktop used pywebview (WebView2 or WebKitGTK), a FastAPI backend serving a built React frontend, SQLite and local model inference. SSE connected background activity and views. The largest ownership bottlenecks were `backend/app.py` (5,214 lines, about 126 routes and global state) and `services/storage.py` (6,378 lines mixing access and domain rules).

<a id="3-unabhängige-neuplanung-greenfield"></a>

## 3. Independent design proposal

The following was a comparison candidate rather than a migration commitment.

<a id="prozessmodell-und-technik"></a>

### Process model and technology

Use an Electron shell, a Rust core as the sole database writer and supervised decode/inference workers. One typed web API serves React desktop and LAN clients. The attraction of bundled Chromium was consistent rendering, especially for maps, at the cost of a new runtime and packaging stack.

<a id="daten"></a>

### Data

Use one SQLite database with numbered migrations, pre-migration rollback copies, a writer actor, pooled readers, stable identities and versioned features. Consider FTS5 trigrams for filename search. The proposal separated human decisions from derived state and allowed indexes to rebuild.

<a id="gesichter"></a>

### Face models and grouping

The proposal used versioned model packages, an explicit model-license gate, constrained grouping over neighbors, stable cluster IDs, multiple representative examples per person and per-person outlier scores. Learned suggestions never overwrite recorded decisions. A shared SigLIP index was an option, not proof of an improvement over the existing lightweight search.

<a id="jobs-änderungen-sync"></a>

### Jobs, edits and synchronization

Use idempotent jobs keyed by content, pipeline stage and model; recover expired work, isolate repeatedly failing files and budget resources by device/volume. The proposal modeled undo with compensating events and SMB publication with per-device segments. Its last-writer-wins name policy was rejected in favor of explicit conflict handling.

<a id="karte-lan-auslieferung"></a>

### Maps, LAN and distribution

Proposed trials included MapLibre with local PMTiles, stay-point clustering, a shared preview/print renderer, a mobile web client, signed packages, crash tests and a 500,000-photo fixture. Evaluate detection recall, verification error, grouping quality and suggestion precision separately. These were proposals, not measured production capabilities.

<a id="4-vergleich-neuplanung-gegen-ist"></a>

## 4. Comparison with the existing system

Both designs use a local database, an HTTP interface and background processing, but their process boundaries, web engines, packaging and model distribution differ. A rewrite would have to reproduce the current product’s recovery, conflict handling and review behavior before making a useful comparison.

<a id="5-review-was-ist-suboptimal-was-übernehmen"></a>

## 5. Findings and recommendations

Adopt specific guardrails where evidence supports them. Do not equate fewer files, a new runtime or a full rewrite with better product behavior.

<a id="gesamturteil"></a>

### Overall verdict

Do not rewrite. Existing recovery, SMB semantics, face review and separation of user decisions from computed results are valuable and tested. Improve ownership and contracts incrementally.

<a id="wo-die-neuplanung-schlechter-ist-als-der-ist-stand"></a>

### Where the clean-sheet proposal is weaker

The existing LAN flow avoids a browser certificate warning. SMB read-back, recovery without synchronized clocks and isolating stuck handles are stronger than the proposed simple leases. Do not auto-merge same-name people. A small dependency set and lightweight image search were real advantages at this baseline.

<a id="empfehlungen-nach-priorität"></a>

### Priorities

First check model redistribution terms; add schema versions, rollback copies, downgrade protection and model/preprocessing fingerprints; improve API response contracts and the LAN landing page. Next split global modules by domain, consolidate undo/event boundaries where compatible, improve frontend cache ownership, add fixed ML quality gates and isolate failing decode/inference jobs. Measure filename search at 100k–500k photos, Windows preview-cache behavior and WebKitGTK map performance before choosing new storage or rendering technologies. Evaluate packaging, signing and test infrastructure separately.

<a id="bewusst-nicht-übernehmen"></a>

### Deliberate non-goals

No Rust rewrite or Electron migration without a demonstrated bottleneck. Do not replace conflict review with last-writer-wins or require a heavy search model merely to enter the app. At the time, the review deferred an internationalization framework until a second language became a concrete requirement.

<a id="unsicherheiten-dieses-reviews"></a>

### Limits of the review

Evidence came from targeted code samples and two analyses, not an exhaustive audit. Trip detection, photobook rendering and the full sync protocol had only a high-level comparison. Legal and scalability concerns require independent verification and measurement.

<a id="nachtrag-prüfung-am-code"></a>

## Addendum: findings checked against code

There were **two**, not three, undo mechanisms. Cannot-link, rejected-person and reference decisions were already explicitly stored. A generated client needs response models to be useful; PyGObject makes a single universal Ubuntu DEB impractical. Confirmed gaps at this baseline: no downgrade-safe schema versioning, no per-embedding fingerprint or face-model checksums, no quarantine for repeatedly crashing files, unindexed filename matching via a Python function and an externally hosted LAN landing page. The hardening plan records the subsequent decisions.

[architecture-hardening.md](../plans/architecture-hardening.md).
