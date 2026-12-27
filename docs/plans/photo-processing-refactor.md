<a id="refactoring-der-bildverarbeitung"></a>

# Reducing repeated photo processing

Compare the same verified sources, decoded pixels, face coordinates and ranked results. A faster code path is not a win if it changes identity checks, silently loses a face or serves a stale crop.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/photo-processing-refactor.md)

<a id="ergebnisse-der-prüfung"></a>
<a id="arbeitsgröße-für-gesichter"></a>

## Findings and candidate working sizes

Twelve 4K photos each decoded once on initial import. Detection, quality scoring, gallery preview and crops already shared pixels; a repeat import of unchanged files needed no decode. The opportunity was **concurrent cold previews**: one gallery view and three crops of the same image could each verify and decode it. In a prototype the joint median fell from 161 to 121 ms for JPEG and 413 to 288 ms for PNG, with byte-identical derivatives.

Do not run face recognition against gallery JPEGs: 480 px previews lost 9 of 105 previously detected targets, and 15 of 96 rediscovered ones moved beyond the 0.50 grouping-distance threshold. The 256 px face crop is for display, not a replacement for the stored aligned embedding. On 3,130 photos and 242 visual searches, gallery-source features changed the first match 60 times. Existing preview decoding can be fast, but creating a preview solely for inference cost more than taking the original path.

The production detector input is 1,024 px; that is separate from the decoded working copy. Native half-size JPEG decoding from 3,840 to 1,920 px retained all 45 baseline detections on ten 4K JPEGs, with 5.93 instead of 23.73 MiB of RGB and 21.07 instead of 88.67 ms median CPU. Feature distance still reached 0.186; PNG did not show the same CPU benefit. Require group photos, small faces, EXIF and pairwise distances before changing model input. Keep compact JPEG for the gallery cache; the smaller WebP output in the measured sample cost considerably more to encode.

<a id="erste-umsetzung"></a>

## First implementation

- Coalesce concurrent cold photo/crop requests for the **same verified source** before entering the source pool. Generate only requested derivatives with the existing writers. Publish each independently after checking generation, content hash and crop. A cancelled subscriber does not cancel other requests; blocking OS access remains bounded by the worker pool. Keep warm-hit, old-record and error paths.
- Filter selective album/person IDs in SQLite before reading vectors. Keep unrestricted scans, ties, source exclusion and ranked results unchanged. Compare plans on empty, small, large and nearly complete sets.
- Where SQLite supports it, materialize one matched set for filename paging and count. Keep the compatible query on older SQLite and for empty text. Check alternate locations, Unicode, visibility, ordering and total counts on empty final pages.

<a id="messung-der-umsetzung"></a>

## Measurements after implementation

On the same twelve 4K inputs, the preview endpoint reduced four decodes to one with identical JPEG bytes and ETags. JPEG median wall/CPU time changed from 164/297 to 154/149 ms; PNG changed from 520/943 to 325/320 ms. Warm cache hits required no decoding. These sample measurements differ from the earlier prototype and should not be generalized to all hardware.

<a id="weitere-schritte-mit-eigenen-messungen"></a>

## Follow-up candidates, not approved defaults

Measure import phase timings, source contention, cold-key duplication and query plans on actual libraries before further changes. Preserve exact identity checks and generation invalidation. Evaluate SQL paging or text indexes against substring, Unicode, navigation and result requirements. Keep React/Vite, FastAPI and pywebview; split routes by domain when their behavior is covered, rather than replacing frameworks on the strength of a single benchmark.

<a id="abnahme"></a>

## Acceptance

Cover concurrent derivatives, byte/ETag parity, eviction and 304 responses, partial failure, content or generation change, subscriber cancellation and capacity for unrelated photos. Compare SQL plans and exact results on the same library. Local and CI workflow checks remain required before merging into `develop`.
