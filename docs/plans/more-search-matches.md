<a id="mehr-treffer-in-inhalts--und-ähnlichkeitssuche"></a>

# More content and image search matches

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/more-search-matches.md)

<a id="ziel"></a>

## Goal

Retrieve up to 200 ranked matches per search, reveal them progressively in the dialog and allow the entire applicable result set to open in Photos. Previously only 24 matches were returned.

<a id="plan-und-unabhängiger-review"></a>

## Design decisions

Rank once. Repeating the query as more matches appear would rescan the index and could re-upload a reference image. At 100,000 photos, keeping 200 rather than 24 cost about 0.5 ms more in the measured ranking step and produced roughly a 20 KB response. Keep the existing five-second budget. The maximum is intentionally equal to `MAX_HISTORY_PHOTO_IDS`, so Back and reload can restore the selection.

<a id="backend"></a>

## Backend contract

`RESULT_DEPTH = 200` is shared by the visual and semantic routes. Clamp the requested limit first, then retain `limit + 1` entries to detect truncation accurately. All paths in `similar()`, `search_image()` and `search_text()` return `truncated` and `candidates` (valid scored photos), including empty, missing-index and cached text results. No public request-format change, new vector cache or LAN endpoint is required.

<a id="oberfläche"></a>

## Dialog behavior

- Reveal the next 24 locally. Reset only on a new result or explicit clearing, including retry, reference or scope changes. Keep the reveal count when weaker matches are enabled.
- Filter visual results first: retain variants and apply the 0.55 threshold to other matches. Offer weaker results only after revealing all strong matches. Comparison uses the entire filtered list, not just mounted tiles.
- Return focus to the first newly shown photo by ID, or to the results heading when none exists. Use a short live count, e.g. „24 von 137 Treffern angezeigt“. Put coverage and truncation explanations outside the live region.
- The upper-limit explanation appears only after all applicable matches have been revealed. Do not imply more strong visual matches exist unless the final returned item passes the threshold or weaker matches are enabled.
- “Open all matches in Photos” passes all applicable match IDs regardless of how many tiles are visible. Opening Photos does not add a relevance sort to its existing collection controls.

<a id="tests"></a>

## Acceptance checks

Exercise exactly the limit and limit-plus-one, partial/empty coverage, consistent text-cache responses, stable ordering, scope filters and source exclusion. Unit-test reveal, reset and the history limit. Browser-test both dialogs, no extra requests, opening all matches, keyboard focus and status announcements, including the last reveal.

<a id="doku-changelog-und-prüfung"></a>

## Help and validation

Align README, in-app help and release notes in both UI languages with the result limit and the localized controls. Run the application gate and the separate affected browser flows; the general gate alone does not run them.

<a id="zurückgestellt"></a>

## Deferred

Content-search thresholds and labels for weak matches need representative library evidence. A relevance sort in Photos, infinite scrolling and results beyond history capacity are separate decisions.
