# Architecture hardening and delivery record

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/architecture-hardening.md)

**Baseline:** v0.27.0, 9 December 2026, `1086a06`. This is a follow-up to the [independent architecture review](../reviews/architecture-greenfield-2026-12.md), not a proposal to replace the application.

### Protect data first

Validate schema versions and back up before migration. Refuse an unsafe downgrade. Record model provenance and embedding space; never compare incompatible vectors. Identify files interrupted by a crash without overwriting human assignments. Review redistribution terms and ship the required notices.

### Maintainability and performance

Separate filename operations from application wiring and storage. Measure indexed filename searches, standardize client error handling and trial typed responses on a small route family. Record before and after states for undoing renames and merges. Preserve shared-library restrictions and avoid treating person deletion as a simple rename. Build the public LAN bootstrap from the project repository.

<a id="L169"></a>

### Delivery status at the time of review

Phases one and two landed in PRs 258 and 259. Later work included:

- Asset name and digest verification with Ed25519 signatures. Key setup and operating-system code signing remain separate responsibilities; see [Contributing](../../CONTRIBUTING.md).
- Shared-memory decoding in helper processes. Retry a crash once, then skip the affected file. Fall back to local decoding if workers cannot start or repeatedly fail. The measured change in import duration (about 3%) was within noise.
- Refresh incompatible embeddings in the background. Match crops by overlap while preserving face identity and manual decisions. Exclude incompatible data until refreshed.
- Measure clustering regressions with a synthetic corpus, BCubed F1 and incorrect assignments. These are not measurements of real face recognition quality.
- Extract listing, directory and reclustering services. Trial event-driven resources for albums without replacing gallery prefetch, scroll anchoring or live updates.
- Measure preview storage and throughput before changing formats. Verify frozen Windows behavior on the target platform.

Do not replace the stack, combine unrelated undo logs, switch clustering without quality evidence or generate a new client for every endpoint in one pass.

<a id="architektur-härtung-review-der-erkenntnisse-und-änderungsplan"></a>
<a id="1-review-der-erkenntnisse"></a>
<a id="bestätigt-und-geschärft"></a>
<a id="korrigiert"></a>
<a id="unverändert-offen-nicht-im-plan"></a>
<a id="2-änderungsplan"></a>
<a id="phase-1-datensicherheit-nächstes-release"></a>
<a id="a1-schema-version-sicherung-vor-migration-schutz-vor-downgrade-m"></a>
<a id="a2-modellherkunft-prüfen-und-embedding-raum-festhalten-m"></a>
<a id="a3-datei-markieren-die-zum-absturz-führt-sm"></a>
<a id="a4-drittanbieterhinweise-und-lizenzentscheidung-s-plus-entscheidung"></a>
<a id="phase-2-wartbarkeit-und-leistung"></a>
<a id="b1-fachbereich-dateinamen-aus-den-god-modulen-lösen-m"></a>
<a id="b2-vorberechnete-suchschlüssel-für-die-dateinamensuche-m"></a>
<a id="b3-einheitlicher-fehlerpfad-im-frontend-client-s"></a>
<a id="b4-personenvorschläge-auslagern-und-antworten-typisieren-m"></a>
<a id="b5-personen-umbenennen-und-zusammenführen-rückgängig-machen-m"></a>
<a id="b6-lan-startseite-aus-der-projekt-ci-ausliefern-sm-nach-entscheidung"></a>
<a id="phase-3-nach-messung-oder-entscheidung"></a>
<a id="umsetzungsstand-dezember-2026"></a>
<a id="reihenfolge-und-abhängigkeiten"></a>
<a id="entscheidungen-des-maintainers"></a>
<a id="bewusst-nicht-geplant"></a>
