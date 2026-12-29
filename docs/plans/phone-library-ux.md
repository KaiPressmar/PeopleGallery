# Finding and choosing photos in a mixed phone library

Design proposal for PeopleGallery at 881e7af. This is a hypothesis from a walkthrough of documented flows and source code. The examples below use invented counts. No user study or live library data was used.

## Shipped scope for initial validation

[Discover](../screenshots/photo-discover.webp) is a focused dialog in Photos. It shows up to 500 matches per page. The background worker indexes the full visible library. Optional Tesseract searches remain on demand in batches of 12. **Last import** uses the most recent completed job. Capture date order applies in Discover and the existing file timeline remains unchanged. Choose up to 48 undated photos for trip review. No import task starts that review automatically.

The worker persists thumbnail comparisons, capture evidence and deterministic quality heuristics. An offline interpreter extracts constraints from German and English requests and passes remaining visual descriptions to the optional local model. A subject field combines the optional local model with explicit filters. Smart albums store criteria. Preferences, exclusions, corrections and separated frames are persistent. The optional ranking adjustment uses category feedback only. Counts record corrections and choices, not measured accuracy.

The following proposals include further work. In particular, unrestricted dialogue, a persistent text index, automatic multi-batch trip review and a user study are outside this first implementation.

## Product decision

Let people get a useful result before asking them to organize a library. Optimize for finding a photo from a fragment of memory, choosing a handful from a crowded weekend, and recovering photos after a phone migration. Validate those jobs with people who share devices, receive compressed photos and rarely curate folders. Age alone is a poor proxy for these habits.

Keep [Photos](../screenshots/photo-library.webp) as the starting point. Compare one optional suggestion in the existing result area with a dedicated discovery page. Both can show suggestions. The inline version retains current filters, works immediately after import and leaves no new destination to learn. A page may be easier to revisit. Test whether people can retrieve a dismissed suggestion through Filters before adding navigation.

## First slice — make the last import useful

1. After adding a folder, offer **Review import / Import ansehen** in Activities. Retain the completed batch by photo IDs. Distinguish newly added items, existing items with new paths, unsupported files and failed reads. Never reconstruct batch membership from file dates. Confirm how long existing import records remain available before promising history.
2. Open the normal grid scoped to this batch. Show one dismissible suggestion when evidence warrants it. For example, **18 photos without a date · Find matching trips / 18 Bilder ohne Datum · Passende Reisen suchen**. Otherwise leave the grid alone. Return to this set through **Last import / Letzter Import**. Clearing the scope restores the prior search and position.
3. Reuse the [trip review](../screenshots/album-suggestion-compact.webp) for batches of up to 48 undated photos. Above that limit, show progress, save reviewed IDs and offer the next group explicitly. Present plausible matches together with evidence and competing trips. An accepted suggestion changes album membership only. Declined pairs stay declined. On no match, allow manual album selection or return.
4. Distinguish dates on the grid, timeline and filters. Offer **Date taken / Aufnahmedatum** as a consistent sort and grouping option alongside file date. Unknowns get a visible group. A copied file's modification date must never masquerade as the day of a party. Keep the current preference until changed.
5. Check the phone import gap early. [Scan recognition](../../backend/services/pipeline.py) includes HEIC and HEIF, while the [photo import list](../../backend/services/photo_formats.py) excludes them. Show skipped counts and an actionable explanation. Evaluate local decoding, orientation, color profiles, HDR previews, packaging and licensing separately. Pair Live Photo assets by matching content identifier when available. Similar filenames alone are weak evidence.

## Second slice — search the way people remember

Example query in German and English

> Lea und Sam am See letzten Sommer ohne Screenshots
>
> Lea and Sam at the lake last summer without screenshots

- Preserve direct filename and folder matches. Offer an editable interpretation below the search field. Show the resolved dates, both confirmed people, the subject and the exclusion. Ask which Lea when several people match. Offer **All together / Alle zusammen** and **Any of them / Mindestens eine Person**. Confirm ambiguous seasons and locations. Use the interface language for labels and the independent format preference for dates.
- Begin with deterministic name, date and filter parsing. Intersect supported constraints by ID before ranking the remaining subject matches with local content search. Preserve the active area or album. If a constraint cannot be applied, explain which one and require a scope choice. A ranked top result list is not an exhaustive count.
- Keep results available during indexing. Show processed coverage and a separate action to search only by known constraints if the model is missing. For zero results, preview one change at a time with real counts where available. Never remove an exclusion automatically.
- Prioritize **Without screenshots / Ohne Screenshots**, **No date / Ohne Datum**, **Not in an album / In keinem Album**, **From chats / Aus Chats** and **Portrait orientation / Hochformat**. Reveal more in existing [Filters](../screenshots/photo-filters-compact.webp). Support the existing saved-filter workflow. A saved search updates as items change. A shared selection stays fixed.
- Later, opt-in local text recognition can retrieve a venue from a poster or an order number from a receipt. Show the matching region on request. Exclude recognized text from logs, sharing and unsolicited previews. Allow deletion of the text index and remove entries when photos leave the library.

## Third slice — choose five photos from a weekend

- Separate identical bytes, identical decoded pixels, edited versions and bursts. Reuse [capture evidence](../../backend/services/capture_evidence.py) for candidate retrieval. The existing three-second window is a starting point for bursts. Check source, composition and visual similarity against a representative to prevent a chain of neighboring frames from swallowing an entire panorama. Treat crops, edits and chat copies as related versions. Keep videos and motion companions distinct.
- Offer **Group similar shots / Ähnliche Aufnahmen bündeln** in View. A stack shows its size and opens all variants. Reuse [Compare photos](../screenshots/photo-comparison.webp). Let people change the cover or split a stack persistently. Each selection states whether it includes one frame or the entire group. No file removal.
- A manual cover wins. Surface favorites and use relative sharpness, exposure and resolution as tie-breakers within one scene. Preserve intentional blur, night shots and unique moments. Avoid judging attractiveness or emotion. Explain concrete differences such as higher resolution.
- For **Choose 5 / 5 auswählen**, start with pinned choices. Spread remaining picks over time, stops and distinct scenes, penalizing redundant frames. If pinned choices exceed the budget, ask to adjust the count. Offer one-tap swaps and preview the exact selection before creating an album or sharing. Never silently add later matches.
- For screenshots, use explicit filename and source evidence first. Screen dimensions alone are insufficient. Keep classification by subject (documents, memes, tickets) separate from origin (chat, camera, screenshot). Test optional local [content search](../../backend/services/photo_search_modes.py) against labeled examples before using it as a classifier. Unknown items stay visible. A correction overrides recomputation.

## Interaction and acceptance

| State       | Wide                                                      | Compact and keyboard                                                                       |
| ----------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Rest        | Normal grid, no permanent suggestion rail                 | Preserve the first photo row and existing navigation                                       |
| Active      | Editable filters above results, one suggestion with count | Show scope and a filter count, open the full list on demand                                |
| Reviewing   | Compare beside the grid with explicit selected count      | A/B comparison, named buttons for every gesture, Escape or Back restores the invoking item |
| Interrupted | Retain accepted changes and current position, offer undo  | Resume after restart, preserve selection on failed writes, announce partial results once   |

Refresh in the background without moving the focused photo. Make suggestions dismissible, reversible and optional. Compute locally, pause heavy analysis while browsing and invalidate derived results by photo and algorithm version. Keep corrections independent of model versions. Do not send inferred categories, location or names to a shared viewer without permission.

## Validation before rollout

Compare with current Photos using the same synthetic collection, counterbalanced tasks and first-time participants. Record task completion, time, wrong-scope actions and how often a suggestion needs correction. Do not infer success from click counts alone.

| Challenge                                                                      | Acceptance check                                                                                                             |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Import 97 undated chat photos plus older originals and unsupported files       | Every file accounted for. Review in 48, 48 and 1 if all eligible. Resume after an interruption. No fabricated time or place. |
| Find two friends together by a lake with two people named Lea                  | Resolve the intended person. Preserve explicit constraints with a partial index, no model and zero matches.                  |
| Choose five from 120 concert photos, including intentional blur and a panorama | Keep pinned choices, recover every variant, share exactly five confirmed items.                                              |
| Find a ticket after hiding screenshots                                         | Restore it through a visible filter without losing the previous search. A correction survives reindexing.                    |
| Ignore all suggestions and open a known filename                               | No extra action, no automatic file changes and no loss of keyboard focus.                                                    |

Test German and English, independent input formats, light and dark themes, keyboard and screen reader access, 320 px width, 200% zoom, offline storage and large libraries. Measure false exclusions separately from suggestion acceptance. If people cannot find a hidden item or mistakenly share an entire stack, revise scope and recovery before expanding recognition.
