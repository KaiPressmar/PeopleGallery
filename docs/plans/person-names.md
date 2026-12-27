<a id="vorname-nachname-und-spitzname-für-personen"></a>

# First names, family names and nicknames

At the original baseline after PR #252, a single `person.name` served both as identity and as the label everywhere. This plan separates those jobs: a stable unique full name, editable parts, short distinguishable labels and predictable names written into filenames. A library with full names can produce „IMG_1234 Anna, Tom.jpg“ without losing „Anna Müller“ or „Tom Schmidt“ in the database.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/person-names.md)

<a id="begriffe"></a>
<a id="grundsätze"></a>
<a id="datenmodell"></a>

## Name contract and storage

| Field                                   | Role                                                                                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                  | Unique full name, retaining the existing normalization and identity semantics. It need not equal the concatenation of the parts. |
| `first_name`                            | Given name(s), including middle names; the everyday first name used for display is the first word.                               |
| `last_name`                             | Family name, including particles and compound or hyphenated names.                                                               |
| `nickname`                              | Preferred short name; it can contain spaces and need not be unique.                                                              |
| `name_parts_basis`, `name_needs_review` | Original full name used to derive the parts, and an uncertainty flag.                                                            |
| Display label                           | Computed for the applicable population; not persisted and never used as an identity.                                             |

Require at least one of first, last or nickname. Normalize edited parts to NFC, trim/collapse whitespace, store blanks as NULL, and enforce the 255-character limits. Do **not** make a blanket NFC conversion of existing full names: identity lookup still uses its existing trim/case comparison. IDs and original assignments remain stable. A parts-only update must omit `name` from SQL SET: an UPDATE OF name trigger can invalidate shared provenance even when the value is identical. A merge keeps the target’s name and parts. Never transmit a derived label as an identifier.

<a id="migration-bestehender-bibliotheken"></a>
<a id="ablauf-und-sicherheit"></a>
<a id="aufteilungsregeln"></a>
<a id="unsichere-fälle-prüfen"></a>

## Migration and uncertain splits

Use one backend splitter. Fill names where the basis differs, including older restores or renames by an older application; rerunning against the same basis must be a no-op. Integrate with all creation/rename/merge/shared-import paths. Migration must not emit history, shared invalidation or assignment side effects. Keep full names and capitalization unchanged. Shared libraries derive local parts deterministically rather than synchronizing guesses.

Preserve apostrophes and hyphens. Extract quoted nicknames („Johanna „Hanni“ Müller“); flag parenthetical qualifiers and comma forms such as „Müller, Anna“ for review. Titles, particles, kinship terms („Oma Gerda“), multiword surnames and non-name text need explicit handling. Preserve ambiguous group names, digits and separators as a nickname instead of silently inventing individual identities. The [rule and fixture matrix](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/person-names.md#aufteilungsregeln) specifies precedence and exceptions.

A directory filter „Namen prüfen“ opens the normal management form. Confirming parts clears the review flag without modifying the full name unless explicitly edited. Review is optional and must not block other work.

<a id="anzeigename"></a>
<a id="ort-der-berechnung"></a>
<a id="regeln"></a>

## Calculating a display label

The backend is authoritative for the complete library; clients consume labels rather than implementing a second abbreviation algorithm. Base preference is nickname, then the first word of the given name, then the family name, then full name. Compare using NFC, casefold and collapsed spaces, preserving accent differences for visible labels. Search can still ignore accents.

For collisions, progressively disambiguate by grapheme prefixes of family names, handling particles, apostrophes, hyphens, combining marks and joiners without truncating their visible characters. Expand near-full prefixes instead of producing awkward abbreviations. Where initials still collide, use a longer name up to the full identity. Resolve collisions **across the entire set**, including a label produced by an earlier pass, until unique. Show the complete name in choices, accessible labels or details whenever the short label differs. A new person can legitimately change an existing computed label; preview that consequence before saving.

<a id="personennamen-in-dateinamen"></a>
<a id="namensform"></a>
<a id="vorhandenen-namensblock-erkennen"></a>
<a id="einstellungen-und-dateinamen-seite"></a>

## Filenames and suffix recognition

`filename_person_name_form` controls listing, counts, preview and apply:

| Form       | Selection and fallback                                                      |
| ---------- | --------------------------------------------------------------------------- |
| `full`     | Default and unknown-value fallback. Preserve historical full-name behavior. |
| `first`    | Everyday first name → nickname → family name → full name.                   |
| `nickname` | Nickname → everyday first name → family name → full name.                   |

Deduplicate by person ID and disambiguate only people **in this photo**, e.g. „Anna M, Anna S“. Do not offer a library-wide display-label form: adding an unrelated Anna must not trigger renames throughout the library. Omit only the abbreviation period generated by the algorithm; preserve user punctuation such as „Kai P.“.

Record the suffix actually written in `image_location.person_name_suffix` for that location. Replace a recognized trailing block, not arbitrary name-like words such as „Oma“. For legacy files without a recorded suffix, use the narrow existing parser with full names and the selected form; cover an empty separator. Recompute candidates on apply and report `preview_changed` if names, options or targets changed. Never resolve a collision by silently overwriting or numbering files: retain `target_exists` and `batch_target_conflict`. Settings and the filename page should preview the same examples and let users deliberately choose a different form.

<a id="schnittstellen-backend"></a>
<a id="frontend"></a>
<a id="grundlagen"></a>
<a id="personen-bearbeiten"></a>
<a id="anzeige-in-allen-ansichten"></a>
<a id="hilfe-readme-und-versionshinweise"></a>

## API, clients and help

Return stable IDs, full names, structured parts, computed labels and review state where needed. Keep older payloads usable. Preview the edited profile and other affected labels without mutation. Check expected original name and library at write time. Keep rename and merge separate: a conflict opens a review, not an automatic merge. The [endpoint matrix](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/person-names.md#schnittstellen-backend) documents the detailed contract.

Use a person store keyed to verified library identity. Search over complete and alternate names, render compact labels in cards, filters and overlays, and disclose the full name when labels differ. Do not lose the original identity in saved filters, URL parameters, comparisons or history descriptions. Use the existing cluster event with a reason rather than introducing a new persons event topic. In the management form, users can review an automatically suggested full name, override it and see the result before saving. Keep README, help and release-note examples aligned with both UI languages.

<a id="tests"></a>
<a id="abnahme"></a>
<a id="nicht-teil-dieses-umfangs"></a>
<a id="review-ergebnis"></a>

## Verification, exclusions and review outcome

Test migration idempotence, older restores, shared triggers and mixed Unicode forms. Test global uniqueness through chained collisions, duplicate nicknames, single names and compound names. Verify stale/concurrent writes, same-photo duplicates, punctuation, suffix changes, preview/apply drift and filename conflicts. Exercise directory search and rename, merge and undo, accessible labels and the actual filename preview/application path; run the repository gate and focused browser workflows.

This plan does not add family-name-first sorting, a title field, birthdates as discriminators, forced renames, nickname uniqueness or an international naming scheme imposed on user data. Two reviews refined suffix tracking, stable identity, fallbacks and fixed-point disambiguation; see the [original decision record](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/person-names.md#review-ergebnis). The „Eileen Marie Collins“ fixture illustrates why a person may retain middle names in their data while labels and the first-name filename form use „Eileen“.
