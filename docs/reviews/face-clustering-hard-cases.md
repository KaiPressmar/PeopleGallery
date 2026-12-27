<a id="belastungstest-für-die-gesichtsklassifizierung"></a>

# Face detection, grouping and identity-review stress tests

Baseline: `develop` at `5377665db490fa68e664fbb5f6e298c27abf0594`. Import, full rebuild and server-side named-profile review were tested separately. The corpus included 1,497 research photos, 980 generated variants and 7,350 synthetic face entries over ten repetitions. Named-profile fixtures ran in isolated SQLite databases.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/face-clustering-hard-cases.md)

<a id="import-neuaufbau-und-kopien"></a>

## Import order, rebuilding and copies

Five variants of 660 faces from 60 identities tested lookalikes and shared photos; five variants of 810 faces from 30 identities stressed repeated copies. Import order affected missed true pairs. Pixel-identical copies at different paths must not let distinct faces in the same picture join. File identity, exact pixel identity and nearby-in-time capture are different evidence; grouping and assignment review need one consistent rule for bursts.

[pipeline.py:1007](../../backend/services/pipeline.py#L1007) · [storage.py:4221](../../backend/services/storage.py#L4221) · [photo_identity.py:65](../../backend/services/photo_identity.py#L65) · [assignment_review.py:143](../../backend/services/assignment_review.py#L143) · [capture_evidence.py](../../backend/services/capture_evidence.py).

<a id="falsche-mehrheiten-und-große-namenslisten"></a>

## Wrong majorities and large name lists

In 124 synthetic configurations and 14 deliberately mislabeled LFW profiles, an unverified majority could flag the correct minority as wrong. With no trusted references, show groups for comparison rather than presenting the majority as truth. More than 256 embedded entries changed the coverage of some checks. With 4,001 names, a cut-off list omitted the best competitor and suggested the runner-up; never recommend a specific alternative from an incomplete comparison.

[assignment_review.py:417](../../backend/services/assignment_review.py#L417).

<a id="echte-profilansichten-und-altersabstände"></a>

## Real profiles and age gaps

Sheffield/UMIST provided 575 grayscale images of 20 people and an identity-separated acceptance split of 277 photos from ten people. A continuous head turn counts as one capture, not many independent votes. FG-NET supplied 362 usable adult photos; in held-out identities the same-group counts were 102/113 within three years, 192/283 at least ten years apart and 58/102 at least twenty years apart. Neither dataset establishes performance on growing siblings.

[Sheffield catalog at NIST](https://tsapps.nist.gov/bdbc/Search/Details/307) · [Graham and Allinson](https://bmva-archive.org.uk/bmvc/1998/pdf/p162.pdf) · [MAT source for the experiment](https://raw.githubusercontent.com/Gitansh963/Clustering-Umist-data/4bdb8e63657f2568b1d101a8bec2d67418b66062/umist_cropped.mat) · [FG-NET research overview](https://doi.org/10.1049/iet-bmt.2014.0053) · [FG-NET dataset, Yanwei Fu](https://yanweifu.github.io/FG_NET_data/) · [ZIP archive used for the experiment](https://raw.githubusercontent.com/yanweifu/yanweifu.github.io/2f4af24cb75d0b51bac5e10fc549eeb6e49a7843/FG_NET_data/FGNET.zip).

<a id="enge-zuschnitte-schwache-bilder-und-verdeckung"></a>

## Tight crops, weak images and occlusion

At the default 1024-pixel detector size only 2/45 tight LFW crops contained a central detection; at 320 pixels or with a gray border the controlled experiment found all 45. Blur and occlusion harmed correct matching most. Measure detector failures separately from grouping and compare a bounded second detector pass rather than globally loosening thresholds.

[face_model.py:36](../../backend/models/face_model.py#L36) · [face_model.py:466](../../backend/models/face_model.py#L466) · [LFW research report](https://people.cs.umass.edu/~elm/papers/lfw.pdf) · [Archived version](https://github.com/Ryao01/lfw/tree/768a31539f598ae7ac1444452c95e3a817985509).

<a id="qualitätsschranke-in-der-ci"></a>

## CI quality gate

The fixed-seed synthetic quality gate generates three corpora of about 1,300 normalized 512-dimensional vectors with lookalikes, noisy faces, age changes, singletons and a heavily represented identity. Keep held-out photo-based checks as well: synthetic vectors do not exercise image decoding or detection.

<a id="umsetzungsplan"></a>

## Implementation plan

First enforce exact-copy contradictions and complete name comparisons. Next use consistent capture evidence, score suspicious subgroups against independently confirmed references, and evaluate a bounded second detector size. Weight comparisons by independent captures. Test quality-aware explanations without confusing poor image quality with unknown identity. Run new rules in count-only mode before changing assignments.

[NIST FATE image quality evaluation](https://pages.nist.gov/frvt/html/frvt_quality.html) · [Probabilistic Face Embeddings](https://openaccess.thecvf.com/content_ICCV_2019/html/Shi_Probabilistic_Face_Embeddings_ICCV_2019_paper.html).

<a id="abnahme-pro-schritt"></a>

### Acceptance by step

Test both distinct crops from identical photos and genuine overlapping duplicates. Repeat large-name cases with incomplete and complete candidate lists. Retain manually reviewed decisions, show representative crops and originals for each suspected subgroup and preserve correction scope, history and undo. Evaluate false merges, missed independent matches, losses before grouping and correction effort, not just aggregate recall.

<a id="abnahme-der-korrekturen"></a>

## Results after corrections

Distinct faces in exact copies remained separate across import, rebuild and a live index updated with a pixel hash. Incomplete name lists withheld the wrong alternative. Misleading direct hints fell from 11 to 2 on 70 blurred images and from 3 to 0 with upper-face occlusion. The bounded second CPU pass raised central detections from 2 to 38 of 45. In five ordered duplicate stress runs all 780 missed true pairs disappeared; shuffled imports still missed 504–936 per variant.

<a id="verwandte-und-ähnlich-aussehende-personen"></a>

## Relatives and lookalikes

Measure three distinct outcomes: suggestions that assign someone to a relative, mixed clusters among unnamed faces and suspicious faces detected within a named group. A strong overall score can hide failures on the relative pairs.

[benchmark-face-lookalikes.py](../../scripts/benchmark-face-lookalikes.py).

<a id="daten-und-nutzungsbedingungen"></a>

### Data and usage terms

The LFW mirror `logasja/lfw`, revision `0ee47979927a48dadf11083cb53b51439fa92dc9`, contains 13,233 images of 5,749 identities. The record pins the file checksum and family-pair manifest. FIW, KinFaceW, FG-NET and AgeDB were not selected for redistribution because the research-use or redistribution terms did not provide the needed permission. Keep raw research images out of the repository.

[lookalike-families.json](../../scripts/lookalike-families.json).

<a id="methode"></a>

### Method

Seed 20261213 selected 28 identities from 13 family groups, 158 background identities and 800 unrelated singletons: 3,488 faces from 979 identities. Take one face per image. Five seeds vary named/query splits. Use the actual model and production scoring paths. Different crops and observations from a burst are not independent reference evidence.

[person_mixed_groups.py](../../backend/services/person_mixed_groups.py).

<a id="ergebnisse-5-startwerte-buffalo_l-cpu"></a>

### Results: five seeds, buffalo_l on CPU

With both relatives named, 418/680 queries were correct and 262 abstained; none selected a relative or third party. With one relative unknown, 5/1,270 chose the relative (0.4%); 4,000 unrelated singleton queries produced no suggestions. Unnamed grouping yielded 1,028 groups, BCubed precision 0.9987 and recall 0.952, with three impure groups (32 faces), one containing relatives. Subgroup checking improved several mixed-group cases without falsely splitting any of 163 pure identities (2,649 faces). Preparing the 3,488 images took 711 s on the shared four-core machine.

<a id="deutung"></a>

### Interpretation and limitations

Adult relatives were closer than typical strangers, but the tested family centroids were outside the 0.5 voting radius. Abstention and a margin over the runner-up helped; they did not eliminate errors when a relative was unknown. The sample contains adult celebrities, mostly press photos, one face per image and few examples for some identities. Do not generalize to children, twins or siblings growing up.

<a id="eigene-bibliothek-kinder-geschwister"></a>

### Checking a private library

The private benchmark opens `DATA_DIR/database.sqlite` with `mode=ro` and reports aggregate distances and counts, never names, images, identifiers or paths. Use a copy when the app is running. Compare within one embedding space, up to 200 faces per person and up to 150 background identities with 20 faces each. The original record includes the command with fictitious pair names.

<a id="reproduktion-der-öffentlichen-messung"></a>

### Reproducing the public measurement

Run `scripts/benchmark-face-lookalikes.py` with a separate cache, optional temporary PyArrow installation and JSON output. The first run downloads the specified LFW data and model into the benchmark area; subsequent runs reuse embeddings. The pure benchmark tests do not need a network connection. Exact commands and dataset provenance are in the archived procedure.

<a id="reproduktion"></a>

## Reproduction of the other experiments

The streaming benchmark regenerates synthetic data per run; the photo benchmark measures actual detections and embeddings. Use the same input pixels, seed and detector size for paired comparisons. The tight-crop comparison uses three photos each from 15 LFW identities selected with seed 2513. The detailed record preserves per-condition tables, commands and input provenance.

[Streaming benchmark](../../scripts/benchmark-face-streaming.py) · [Photo benchmark](../../scripts/benchmark-face-hard-cases.py).
