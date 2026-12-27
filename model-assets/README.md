<a id="optionale-modelle-für-face-manager"></a>

# Optional models for PeopleGallery

Similar-photo and content search use the block-quantized INT8 version of SigLIP 2 Base Patch16 224. The archive includes the Apache-2.0 license, provenance and quantization details. During installation, the app verifies model data against its bundled checksums.

| Archive                                      |     Bytes | SHA-256                                                            |
| -------------------------------------------- | --------: | ------------------------------------------------------------------ |
| siglip2-base-224-block-int8-124a5ea25819.zip | 377366538 | `124a5ea25819f276ac9cd1cfe43a82a73e5c14f7f171b5841378a8e2014e320d` |

The [verified ZIP](https://github.com/KaiPressmar/PeopleGallery/releases/download/models-siglip2-124a5ea25819/siglip2-base-224-block-int8-124a5ea25819.zip) is a standalone GitHub release asset. The app requests the binary archive by its GitHub repository and asset IDs so a repository rename leaves the download address unchanged. App installers do not contain model weights. The encoder ID and existing search data remain unchanged.

The [model catalog](../backend/models/model_catalog.py) also lists the two face-recognition files sourced directly from OpenCV. Installation and repair use only the catalog sources. The app verifies file size and SHA-256 before installation; using a verified model locally does not require another download. For a new model package, check checksums, license notices and feature compatibility. Do not change which app release GitHub marks as latest.

The referenced Google model card identifies the license as Apache-2.0. The archive includes the license, the INT8 modifications in `quantization.json` and the provenance of the intermediate FP32 export in `tokenizer/timich-source-provenance.json`. When replacing a model, check notices and redistribution rights for the files actually included. The repository license does not automatically cover all model artifacts.

[Google model revision](https://huggingface.co/google/siglip2-base-patch16-224/tree/75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2) · [Timich ONNX export](https://github.com/rsahara/timich-agent/releases/tag/v0.4.5)
