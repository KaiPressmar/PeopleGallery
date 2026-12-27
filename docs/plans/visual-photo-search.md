<a id="bildsuche-anhand-einer-vorlage"></a>

# Find photos using a reference image

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/visual-photo-search.md)

<a id="plan-und-unabhängiger-review"></a>

## Pilot and review decisions

A pilot compared 14 originals with 42 variants. MobileNetV2 ranked the source first for 14/14 crops, compared with 6/14 using image hashes. Both found 14/14 compressed and brightened versions. This supports a manual search feature, **not** automatic grouping or identity assignment.

Bind each vector to photo ID, registered content hash and model version. Guard reads and writes with library generation because IDs may be reused after restore. The initial local SQLite index capped preparation at 50,000 photos; [later scheduling work](background-work-and-photo-search.md) extended coverage. Do not include the index in backups or shared libraries. Previously prepared entries remain usable when work is paused. Import including finalization, interactive photo and review access, grouping, suggestions, visible previews and path checks take priority over speculative work.

Display actual indexed coverage, including partial results. The user can pause, resume, turn off preparation or remove the vectors. Fetch the model only when enabled. Apply album or person scope **before ranking**; visual resemblance is not proof of byte identity, a matching face or a safe relink.

<a id="einstiege-und-weitere-einsatzmöglichkeiten"></a>

## Entry points and further evaluation

Use the gallery as the common entry point from Photos, map, albums and people. Keep reference and candidate distinguishable, show progress in the dialog and offer to open matches in Photos. Link help and maintenance controls to the same status, not another index.

Potential extensions include browsing a recent import, finding an alternative album or photo-book image, and manually comparing face contexts or missing-photo candidates. None authorizes assigning identities, relinking files or cleaning up originals automatically. Evaluate real bursts, heavy crops, unrelated collections with similar motifs and storage-limited libraries. Measure retrieval quality, time to the first useful match, import throughput and latency when opening a photo or review.
