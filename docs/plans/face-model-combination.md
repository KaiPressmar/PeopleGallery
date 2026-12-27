<a id="umsetzungsplan-foto-stapel-und-bessere-personenprüfung"></a>

# Photo stacks and better person review: decisions and evidence

Use stacks as a **reversible view of related photos**, not as a new photo identity or evidence of a person’s identity. Keep analyzing each distinct photo. The [workspace implementation plan](photo-review-workspace.md) owns execution; the [UI scope contract](photo-workspace-ui.md) governs filters and selection.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/face-model-combination.md)

<a id="p0--personenzuordnung-während-langer-importe"></a>

## P0: usable review during a long import

For a 10,000-photo import, existing review work should remain usable immediately, and newly committed faces should become manually reviewable before import completes. This is a workflow goal, not permission to accept stale suggestions. Confirm/reject rechecks suggestion token, library, selected IDs, group membership and competing references inside its transaction. A 409 changes nothing; on temporary writer contention (503), retain the selection and let the user retry.

Expose a bounded, paginated per-job partial view of committed photos with finished face analysis, current image revision and still-open faces. Do not set job-ready early, return provisional groups or infer that a later group member was selected. Bind a manual decision to the exact face IDs, expected assignments and current library. Background placement must skip anything already handled, even if placement planned earlier. Reuse interactive scheduling rather than halting import or queueing an independent global rebuild.

The acceptance plan includes overlapping saves and placement, growing groups, changed originals, competing references, duplicate submission, restart and library replacement. Measure time to first manual decision, p95 save time, 503 rate, throughput and usable card count. A representative 10,000-photo test is an acceptance requirement, not a completed benchmark.

<a id="produktvergleich-was-sich-übertragen-lässt"></a>
<a id="was-der-aktuelle-code-bereits-kann"></a>

## What to reuse and what not to copy

Other products help distinguish duplicates, variants and named people. PeopleGallery already has content identity, per-location visibility, capture evidence, face groups, proposals, source comparison and image search. Use those paths; do not infer a person from a visually similar photo, transpose boxes or names across a burst, or use a global gallery as authorization for files at a particular location.

<a id="stapelmodell-nutzersicht-und-rechenersparnis-getrennt-planen"></a>

## Stack model: user grouping versus compute reuse

Byte-identical copies are locations for one photo; reversible presentation may describe their origin. Equal decoded pixels, crops, edited variants, near-in-time frames and similar-looking photos have different guarantees. Keep source, crop, box, original availability and permissions explicit. Apply visibility and scope to the same actual location, not just the photo ID. Distinct photos retain separate face analysis and human decisions. Any reuse of raw model inference requires separate parity, version, revision and profitability evidence; a useful UI grouping is not that evidence.

<a id="gestufte-umsetzung-und-freigabe"></a>
<a id="0-vor-dem-produktcode-vorhandene-wege-und-belege-abnehmen"></a>
<a id="1-zwei-kleine-getrennt-auslieferbare-ui-verknüpfungen"></a>
<a id="2-zwei-eng-begrenzte-lernversuche-nach-dem-ersten-schritt"></a>
<a id="querschnittsabnahme-vor-jeder-freigabe"></a>

## Staged implementation and release gates

1. **Baseline.** Reproduce additional real suggestions and conflicts using the existing person and group workflows. Measure steps, evidence availability and erroneous acceptance; establish what inspecting original, crop or alternate file location already solves.
2. **Two independent navigation changes.** Link from a group to suggestions only for the intersection of explicitly selected source faces, valid published suggestions and the current scope. Enter the target with no implicit selection; an empty intersection is not a request for all suggestions. Separately, improve access to a better comparison image or an alternative location within the existing original-photo dialog. Preserve the anchor, candidate, scope and return path.
3. **Two small experiments, not defaults.** Test the ordering of clear confirmed reference faces across independent captures, and test finding a clearer visible variant for manual comparison. Keep automatic identity, persistent stacks, new ranking and scan skipping out of both experiments.

Verify ambiguous relatives, mixed faces, copied frames, new people entering a scene, missing originals, read-only locations, library switch, stale evidence and undo. A scoped link must never turn Enter into blanket confirmation.

<a id="was-der-größere-versuch-gezeigt-hat"></a>

## Larger experiment

At reference revision `9e3e471`, isolated LFW experiments used identity/family-separated halves and three deterministic splits. For 549 open faces (376 assignable), published group proposals found 237–272 correct face/person pairs, batch proposals found 70, and their union found 261–291: **19–24 additional** over groups alone. Agreement-only found 46–51. No wrong names were observed in the tested unknown sets; the small family sample does not establish a safe auto-accept rate.

Prioritizing agreement reduced correct faces on the first ten group cards from 70–76 to 34–38 in the acceptance half. Do not combine the rankings by default, add a speculative group bridge or switch encoders based on this evidence. See [hard-case evaluation](../reviews/face-clustering-hard-cases.md) and the [benchmark harness](../../scripts/benchmark-face-lookalikes.py).

<a id="wo-mobilenet-und-siglip-tatsächlich-helfen"></a>
<a id="nachprüfung-zwischenlayer-und-kostenlose-modellsignale"></a>

## MobileNet, SigLIP and intermediate signals

For 60 probes against 620 portraits, both encoders retrieved the same resized/compressed source in the top five 60/60 times. After cropping/mirroring/JPEG the results were 58/60 for MobileNet and 59/60 for SigLIP. Excluding the source, another photo of the same person appeared in the top five 19/60 and 56/60 respectively; SigLIP’s first item had the right identity only 43/60 times. This supports candidate browsing, not identity inference.

Intermediate MobileNet features improved ordering of some retrieved variants but did not recover missing candidates or outperform geometric verification on that comparison. Blur, local substitution and misalignment remain counterexamples. A small display-only reference-order experiment favored good quality followed by detection score in its held-out split; it does not authorize changing assignments. The packaged SigLIP encoder exports global 768-dimensional image and text vectors, not aligned patch/text vectors.

<a id="unabhängiger-peer-review-und-eingearbeitete-korrekturen"></a>
<a id="evidenzgrenzen-und-nächste-entscheidung"></a>

## Review conclusions and evidence limits

Independent product, recognition and data-integrity reviews narrowed the plan to reversible experiments and specific links. LFW is predominantly cropped press portraits, not labeled household bursts or a representative multi-person library; possible training overlap is unresolved. The original study’s 125 focused tests and later 43 copy/identity tests are historical evidence, not proof of new throughput savings. Do not enable persistent stacks, inference sharing, global compaction or automatic names without independent acceptance.
