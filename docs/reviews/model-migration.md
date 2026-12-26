<a id="face-manager--pflichtumstieg-und-gesichtskorrekturen"></a>

# Required model migration and manual face corrections

This review covers the mandatory model change for the three analysis features. Photos remain accessible offline. Model downloads require an explicit feature choice; no switch back to the old models is offered.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/model-migration.md)

<a id="was-die-nutzer-sehen"></a>

## User experience

On first setup, enable both photo searches, optionally add faces, or defer individual features. Updates preserve disabled search modes and do not block access to photos. A full download is about 416 MB; a verified SigLIP 2 package leaves about 39 MB. Device-local automatic downloads can be disabled. Migrate compatible SigLIP vectors and image fingerprints after checking image ID, content, model, dimension and norm. MobileNet vectors are incompatible. Compute missing fingerprints without rerunning the model. Offline originals stay pending. Remove old indexes or known packages only with explicit confirmation and a ready replacement; leave user archives and unknown or external files alone.

<a id="was-andere-anwendungen-vormachen"></a>

## Lessons from other applications

Lightroom Classic and Apple Photos distinguish library migrations or repair from backups of originals. Explain that names and assignments survive, and that a database copy does not back up photos. Immich illustrates the cost of changing an index model: reuse compatible features rather than promising every image needs inference. Ente separates downloading from local processing; an installed package is not proof of a complete index.

[Lightroom Classic](https://helpx.adobe.com/lightroom-classic/kb/catalog-faq-lightroom.html) · [Immich](https://docs.immich.app/administration/system-settings/) · [Ente](https://ente.io/help/photos/features/search-and-discovery/machine-learning/) · [Apple Photos](https://support.apple.com/en-us/118221).

<a id="modellwahl-und-messgrundlage"></a>

## Model choice and measured evidence

YuNet 2026may (MIT) and SFace 2021dec (Apache-2.0) found 1,938 of 2,050 matching pairs with no wrong pairs in the second trial album at distance 0.500; a looser threshold mixed identities. INT8 SigLIP 2 Base Patch16 224 with image fingerprints ranked 98/100 vacation subjects first. DINOv2 sometimes did better on strong crops and screenshots. The same SigLIP package placed the target in the top five for 232/250 German text queries. These are fixture results, not guarantees for other libraries.

[YuNet 2026may](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet) · [SFace 2021dec](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface) · [SigLIP 2 Base Patch16 224](https://huggingface.co/google/siglip2-base-patch16-224/tree/75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2).

<a id="technische-umsetzung-und-unabhängiger-review"></a>

## Implementation and independent review

Set the embedding-space ID before first inference, archive old thresholds and regenerate derived suggestions. Four copies of SFace’s 128 normalized values scaled by 0.5 preserve norm and dot product in the existing 512-value format. A box edit invalidates old features immediately. Accept new local features only from an unambiguous, sufficiently large, aligned detection; a second aligned example raised correct suggestions from 370 to 389 of 400. A name-only change need not discard the vector. Preserve references, rejections and pair separations. Before storing a delayed result, recheck image identity, box, status, time and previous features. A correction does not retrain the model. Similar-photo and text search share an index but retain separate switches and coordinated pause/restart behavior.

<a id="verifikation-und-grenzen"></a>

## Verification and limits

Linux CPU checks used real packages, three manual boxes with EXIF orientations 1, 6 and 7, and an older vector. Both SigLIP vectors in a two-photo search remained byte-identical; both missing fingerprints were rebuilt without inference. Image and German text search ranked the target first; restart did not re-encode. Tampered and additional files exercised cleanup boundaries. Browser tests simulated transfers; separate checks exercised real downloads/inference. Native Windows, GPU acceleration and mixed-version deployments across real devices were not verified.

<a id="automatischer-bezug-und-open-source"></a>

## Automatic downloads and open-source notices

Describe sources, sizes and future download behavior when people enable features. The design does not add a per-file license prompt; this is a product choice, not a blanket legal determination. Keep MIT application licensing separate from individual model notices and redistribution terms. Credit OpenCV/project model publishers and the Apache-2.0 SigLIP package, preserve changes and notices, and distinguish GitHub downloads from local face analysis. The dated German record gives the original EU/German legal discussion and sources; it is not legal advice.

<details>
<summary>Evidence and references</summary>

[YuNet](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet/LICENSE) · [SFace](https://github.com/opencv/opencv_zoo/blob/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface/LICENSE) · [Redistribution conditions, section 4](https://www.apache.org/licenses/LICENSE-2.0#redistribution) · [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) · [German data protection authorities, digital services guidance, paras. 22 and 94–95](https://www.datenschutzkonferenz-online.de/media/oh/OH_Digitale_Dienste.pdf) · [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) · [EDPB guidelines 2/2023, paras. 44 and 52–53](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) · [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=de) · [Article 2(10) and (12)](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-2) · [Art. 3](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-3) · [Annex III](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3).

</details>
