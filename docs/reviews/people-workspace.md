<a id="ui-review-der-personenansichten"></a>

# Review of the People workspace

This review follows the person directory, person profiles, unnamed faces, suggested assignments, archived faces and correction flows. It separates evidence from rendered UI checks, research fixtures and proposals for future thresholds.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/people-workspace.md)

<a id="nachprüfung-gruppen-nacheinander-bearbeiten"></a>

## Follow-up: reviewing one group at a time

Adjacent tiles looked like one selection. Give the open group a distinct boundary, show its scope before assigning, and keep Next/Previous within the filtered results. Compact actions must not displace crops. Keep archive counts legible and previews recognizable. Screenshots cover the directory, compact review, suggestions, bulk review, outliers, comparison and shared cases.

<details>
<summary>Evidence and references</summary>

[People unnamed](../screenshots/people-unnamed.webp) · [People review compact](../screenshots/people-review-compact.webp) · [People archive unknown](../screenshots/people-archive-unknown.webp) · [People suggestions compact](../screenshots/people-suggestions-compact.webp) · [People suggestion batch compact](../screenshots/people-suggestion-batch-compact.webp) · [People directory](../screenshots/people-directory.webp) · [People profile compact](../screenshots/people-profile-compact.webp) · [People management](../screenshots/people-management.webp) · [People outliers compact](../screenshots/people-outliers-compact.webp) · [People profile comparison compact](../screenshots/people-profile-comparison-compact.webp) · [People shared review](../screenshots/people-shared-review.webp) · [Apple Photos](https://support.apple.com/en-asia/guide/photos/phtad9d981ab/mac) · [Google Fotos](https://support.google.com/photos/answer/6128838) · [Immich](https://docs.immich.app/features/facial-recognition/).

</details>

<a id="nachprüfung-arbeitsabläufe-und-kompakte-fenster"></a>

## Follow-up: workflows in compact windows

Make photos and crops the first useful content. Move secondary controls behind stable actions without dropping search, keyboard navigation or access to bulk review. In compact mode select a group before entering its focused detail; do not make every group expand into an enormous page.

<a id="befunde-nach-ansicht"></a>

## Findings by view

Distinguish browsing people from correcting assignments, searching suggestions from accepting them, and individual from whole-group actions. Keep 120 × 120 px face crops where possible. Make visible, selected and all matching results distinguishable in photo/map views; returning from details should restore the correct person, group and focus.

<a id="messpunkte-vor-und-nach-der-änderung"></a>

## Before-and-after measurements

At 1280 × 720 the first suggestion crop moved from y=561 to 413 px and the first unnamed face from 541 to 421 px; visible unnamed faces increased from 4 to 10. At 1024 × 640 the first suggestion moved from y=653 to 442 and opening the 137-face test group reduced total page height from 93,647 to 594 px. At 1024 × 600 the first archive crop moved from y=459 to 304.

<a id="funktionsprüfung"></a>

## Functional checks

Exercise representative directory, profile, suggestion, bulk, archive and comparison journeys as well as narrow layouts. Check selection, exact assignment scope, keyboard focus and the route back; screenshots alone do not prove the correct faces were changed.

<a id="gestaltungsgrundlagen"></a>

## Design rationale

Photo products distinguish finding, naming and correcting people. List/detail patterns retain context in wide windows and show one focused surface on narrow screens. Reveal infrequent tools progressively, use visible labels and selection scope for batch actions, and verify target size, visible focus and modal focus return.

<details>
<summary>Evidence and references</summary>

[Microsoft list/detail guidance](https://learn.microsoft.com/en-us/windows/apps/design/controls/list-details) · [NN/g on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) · [IBM Carbon on bulk actions](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) · [NN/g on recognition](https://www.nngroup.com/articles/recognition-and-recall/) · [W3C target sizes](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum) · [W3C visible focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum) · [W3C dialog focus](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [Adobe Lightroom Classic](https://helpx.adobe.com/de/lightroom-classic/desktop/organize-photos-in-lightroom-classic/face-recognition.html) · [digiKam People View](https://docs.digikam.org/en/left_sidebar/people_view.html).

</details>

<a id="abnahme-der-gruppierung-und-fehlerhinweise"></a>

## Grouping and unusual-assignment acceptance

Use identity-separated evidence and independent captures. LFW correct pairs changed from 2,656/2,719 to 2,642/2,719; Olivetti stayed at 779/804 and Faces94 at 1,183/1,183. For intentionally wrong pairs, LFW detection rose from 0/48 to 16/48 and Olivetti from 0/14 to 12/14. For LFW single misassignments, detection stayed at 20/24 with one false alarm among 408 correct faces. Name suggestions were correct for all 131 proposed faces, out of 216 eligible; abstention matters as well as precision.

[LFW research report](https://people.cs.umass.edu/~elm/papers/lfw.pdf) · [LFW repack, pinned revision](https://github.com/Ryao01/lfw/tree/768a31539f598ae7ac1444452c95e3a817985509) · [AT&T Laboratories Cambridge (formerly Olivetti Research Laboratory)](https://cam-orl.co.uk/facedatabase.html) · [Faces94 archive, pinned revision](https://raw.githubusercontent.com/Foundations-of-Applied-Mathematics/Data/8508759c6a4cb4b27f2b44a960bdd7f45bf7f890/FacialRecognition/faces94.zip) · [Dataset description and terms](https://liverpoolhopepsychologydept.github.io/Labs/stimBanks/faces2.html) · [Benchmark runner](../../scripts/benchmark-face-clustering.py) · [AdaFace, CVPR 2022](https://openaccess.thecvf.com/content/CVPR2022/html/Kim_AdaFace_Quality_Adaptive_Margin_for_Face_Recognition_CVPR_2022_paper.html).

<a id="nachprüfung-bei-verändertem-erscheinungsbild"></a>

## Follow-up: changing appearance

When a mismatch depends on missing similarity, consider later confirmed references as well as the shortlist. On a 444-photo LFW sample, correct assignments raised 0/42 warnings for clear glasses, 1/11 for sunglasses, 0/3 for visible age difference and 0/56 for an unusual angle. The intentionally wrong cases detected were 16/22, 3/4, 2/2 and 17/22 respectively. The tiny age sample is not a general validation. Separate weak evidence, alternate appearance and identity.

<details>
<summary>Evidence and references</summary>

[CAVE-Face-Verification](https://www.cs.columbia.edu/CAVE/projects/faceverification/) · [LFW attributes](https://github.com/wei1232025-source/PCGRAD-on-LFWA/blob/075e98d7cc366012313c0ecc3276b1f4c0ef21dd/lfw_attributes.txt) · [LFW research report](https://people.cs.umass.edu/~elm/papers/lfw.pdf) · [Set-to-Set Recognition, CVPR 2017](https://openaccess.thecvf.com/content_cvpr_2017/html/Liu_Quality_Aware_Network_CVPR_2017_paper.html) · [AdaFace](https://openaccess.thecvf.com/content/CVPR2022/papers/Kim_AdaFace_Quality_Adaptive_Margin_for_Face_Recognition_CVPR_2022_paper.pdf) · [MagFace](https://openaccess.thecvf.com/content/CVPR2021/papers/Meng_MagFace_A_Universal_Representation_for_Face_Recognition_and_Quality_Assessment_CVPR_2021_paper.pdf) · [CR-FIQA](https://openaccess.thecvf.com/content/CVPR2023/html/Boutros_CR-FIQA_Face_Image_Quality_Assessment_by_Learning_Sample_Relative_Classifiability_CVPR_2023_paper.html) · [Specs on Faces](https://sites.google.com/view/sof-dataset/home) · [Head coverings and hair changes](https://doi.org/10.1371/journal.pone.0084754) · [CALFW](https://arxiv.org/abs/1708.08197) · [CFP](https://engineering.jhu.edu/vpatel36/wp-content/uploads/2018/08/WACV2016_CFP.pdf) · [Goldilocks, CVPR 2026](https://openaccess.thecvf.com/content/CVPR2026/papers/Wu_Goldilocks_Test_Sets_for_Face_Verification_CVPR_2026_paper.pdf).

</details>

<a id="nachprüfung-mit-lookalikes-familien-und-serienbildern"></a>

## Follow-up: lookalikes, families and bursts

On the independent split, the current grouping joined none of 26 annotated lookalike pairs and none of 170 cross-person photo pairs from four families. All 32 Brunelle portraits were detected and all eight held-out published pairs remained separate, with only one image per person. A universal 0.35 cutoff for pairs lost true matches; requiring every possible comparison at 0.50 reduced LFW recall from 2,642 to 2,140/2,719. Test richer neighborhood evidence and independent photos instead of copying a threshold from a small family sample.

<details>
<summary>Evidence and references</summary>

[Face-Human-Bench, pinned revision](https://github.com/lxq1000/Face-Human-Bench/tree/622f1f36ed1c4aeeb48e5af6b6a14f91b2fed238/data/Face-Human-Bench) · [LFW research report](https://people.cs.umass.edu/~elm/papers/lfw.pdf) · [Cell Reports study](https://www.cell.com/article/S2211124722010750/pdf) · [Portrait archive, pinned revision](https://github.com/mesteller-bioinfolab/lookalike/blob/f6125c086d9d5588e6090e40d31794d055061db9/FB_LAL_images.zip) · [Approximate Rank-Order](https://arxiv.org/abs/1604.00989) · [Constrained Face Clustering](https://arxiv.org/abs/1706.05067) · [HDBSCAN](https://researchonline.jcu.edu.au/46784/) · [Learned connectivity](https://openaccess.thecvf.com/content_CVPR_2020/html/Yang_Learning_to_Cluster_Faces_via_Confidence_and_Connectivity_Estimation_CVPR_2020_paper.html) · [Probabilistic Face Embeddings](https://openaccess.thecvf.com/content_ICCV_2019/html/Shi_Probabilistic_Face_Embeddings_ICCV_2019_paper.html) · [Goldilocks protocol and data access](https://github.com/HaiyuWu/SOTA-Face-Recognition-Train-and-Test#hadrian-eclipse-and-nd-twins) · [Guidelines for Human-AI Interaction](https://doi.org/10.1145/3290605.3300233).

</details>

<a id="abnahme-der-zweierprüfung-und-gruppenverbindungen"></a>

## Pair review and group merges

Allow low-evidence pairs to be reviewed, confirmed or split. A split remains effective during regrouping; undo/redo check both groups and leave later arrivals untouched. Merging groups with several captures now requires two direct matches based on four independent photos, preventing bridges through one example or duplicate copies. In LFW tuning, 2,609/2,684 true pairs were found versus 2,619 previously; the held-out LFW, appearance and Faces94 checks were unchanged. Recheck suggestions against current references, corrections and exact-copy conflicts before accepting.

<a id="regelmäßige-selbstkalibrierung-im-hintergrund"></a>

## Periodic background calibration

The first stage measures only while idle, no sooner than 14 days and at least 30 independent captures with changed confirmations or relevant corrections. Separate tuning and acceptance by identity and exclude duplicated/correlated captures across that boundary. Keep counts local; neither active settings nor confirmed names change during measurement. Applying a candidate to future suggestions requires a separate gate with enough close counterexamples, manageable review load and a way to restore the previous profile.
