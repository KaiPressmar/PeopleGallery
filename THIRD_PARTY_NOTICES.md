<a id="hinweise-zu-software-und-daten-von-dritten"></a>

# Third-party software and data notices

PeopleGallery’s own source code is available under the [MIT License](LICENSE). Third-party software, models and data used by the application have their own terms. This document identifies the main components and their licenses. The terms that apply to the particular files used and to their sources govern.

“Verified” means that the information was checked against package metadata, license files, published wheels or `frontend/package-lock.json`. The “Verification” column identifies the source where it matters. “Not verified” means that the information comes from project documentation and was not confirmed against an installed package. The source inventory (`scripts/inventory-dependencies.py`) covers declared Python requirements and the frontend lockfile. It does not list the Python package versions or native libraries actually bundled. Ubuntu packages include a separate list of bundled Python package versions in `/opt/face-manager/bundle-manifest.json`.

<a id="python-laufzeitabhängigkeiten"></a>

## Python runtime dependencies

Sources: `backend/requirements.txt`, `backend/requirements-desktop-gpu.txt` and `packaging/linux/requirements.txt`.

| Package | License | Verification |
| --- | --- | --- |
| aioquic | BSD-3-Clause | Verified |
| cryptography | Apache-2.0 or BSD-3-Clause | Verified |
| fastapi | MIT | Verified |
| hnswlib | Apache-2.0 | Verified |
| insightface 0.7.3 (code) | MIT; see the section on InsightFace | Verified (PyPI metadata and package README) |
| numpy | BSD-3-Clause and others (0BSD, MIT, Zlib and CC0-1.0 for bundled components) | Verified |
| onnxruntime-gpu | MIT | Verified (PyPI metadata for 1.23.2 and 1.26.0) |
| onnxruntime-ep-openvino | MIT for the plugin code only; for bundled OpenVINO libraries, see “OpenVINO” | Verified (Windows wheel metadata for 1.8.1) |
| opentelemetry-api | Apache-2.0 | Verified |
| pillow | MIT-CMU | Verified |
| pi-heif | BSD-3-Clause (Python code), LGPLv3 (decoder wheels with [libheif](https://github.com/strukturag/libheif) and [libde265](https://github.com/strukturag/libde265)) | Verified (1.4.0 wheel metadata and LICENSES_bundled.txt) |
| psutil | BSD-3-Clause | Verified |
| pywebview | BSD-3-Clause | Verified (PyPI metadata for 5.4) |
| tokenizers | Apache-2.0 | Verified |
| uvicorn | BSD-3-Clause | Verified |
| PyInstaller (Windows build only) | GPL-2.0-or-later with a special exception permitting its use to build and distribute non-free programs as well. The exception covers the bootloader in the installer. | Verified (PyPI metadata for 6.22.3) |

Key bundled transitive dependencies: starlette (BSD-3-Clause), pydantic (MIT), onnx (Apache-2.0), scipy (BSD-3-Clause, verified against PyPI metadata), scikit-image (BSD-3-Clause, verified against PyPI metadata), requests (Apache-2.0), protobuf (BSD-3-Clause), ml_dtypes (Apache-2.0), typing_extensions (PSF-2.0), websockets (BSD-3-Clause), httptools (MIT), uvloop (MIT or Apache-2.0), watchfiles (MIT), PyYAML (MIT), python-dotenv (BSD-3-Clause), click (BSD-3-Clause), h11 (MIT) and anyio (MIT). Run the package inventory for the full list.

Additional transitive dependencies of InsightFace 0.7.3, verified against the package’s `setup.py` and PyPI metadata for the versions listed:

| Package | License | Included in |
| --- | --- | --- |
| opencv-python-headless (OpenCV-Python) | Apache-2.0. The wheel bundles FFmpeg and other libraries under the LGPL (version 2.1 or 3.0, depending on the library, according to `LICENSE-3RD-PARTY.txt`), and libvpx (BSD-3-Clause), as separate, replaceable shared libraries. | Windows and Ubuntu |
| albumentations 2.0.x (including albucore) | MIT | Windows and Ubuntu (loaded when `insightface.app` is imported) |
| tqdm | MPL-2.0 and MIT | Windows and Ubuntu |
| certifi (via requests) | MPL-2.0 | Windows and Ubuntu |
| matplotlib | Matplotlib license (PSF-based) | Ubuntu (in the private package directory); on Windows only if imported |
| scikit-learn | BSD-3-Clause | Ubuntu; on Windows only if imported |
| prettytable | BSD-3-Clause | Ubuntu; on Windows only if imported |
| cython (InsightFace build dependency only) | Apache-2.0 | Ubuntu (in the private package directory); not executed |
| easydict | LGPL-3.0 | Ubuntu (as readable, replaceable Python source in the private package directory); not imported by PeopleGallery |

Windows only: pywebview 5.4 depends on bottle (MIT), proxy_tools (MIT), pythonnet (MIT) and clr_loader (MIT). These are verified against PyPI metadata; the clr_loader license was verified against the license file in wheel 0.3.1.

InsightFace 0.7.3 requires `albumentations` without a version limit. The release requirements constrain it to `<2.1` (MIT). Its successor, AlbumentationsX, is licensed under AGPL-3.0; `scripts/check-python-dependencies.py` fails if it is installed.

Bundled versions may vary by release. The application includes the license texts for the packages it actually contains (see “Bundled license texts”).

<a id="mitgelieferte-lizenztexte"></a>

## Bundled license texts

The installers copy license files from the bundled Python packages’ `*.dist-info` directories, including NVIDIA’s `License.txt` files and OpenCV’s `LICENSE.txt` and `LICENSE-3RD-PARTY.txt`, to the following locations:

- Windows: `<installation directory>\_internal-<version>\licenses\<package>-<version>\`
- Ubuntu: `/usr/share/doc/face-manager/third-party/<package>-<version>/`

**MPL-2.0 components (certifi, tqdm)** are used without modification. Their source is available from the respective projects: [certifi](https://pypi.org/project/certifi/) · [tqdm](https://github.com/tqdm/tqdm).

**LGPL components** (FFmpeg and other libraries in the OpenCV wheel, plus easydict on Ubuntu) are included without modification. The OpenCV wheel provides its libraries as separate shared libraries; easydict is included as Python source on Ubuntu. General links to upstream sources do not establish compliance for the particular binaries redistributed. For each release, verify the exact libraries and versions, the corresponding source including changes and build configuration, and the terms of the applicable LGPL version. This includes the requirements concerning replacement of libraries and reverse engineering for debugging modified libraries. [FFmpeg legal notices and checklist](https://ffmpeg.org/legal.html) · [opencv-python](https://github.com/opencv/opencv-python/releases) · [easydict](https://github.com/makinacorpus/easydict).

<a id="frontend-laufzeitabhängigkeiten"></a>

## Frontend runtime dependencies

Both the desktop build and the public Wi-Fi landing page include a `LICENSES.txt` file containing the project license and the full license texts for the npm components actually included. For the Wi-Fi landing page, the file is alongside the page itself. Desktop packages place it alongside the built application interface.

| Package | License |
| --- | --- |
| react | MIT |
| react-dom | MIT |
| react-masonry-css | MIT |
| qrcode-generator | MIT |
| scheduler (from react-dom) | MIT |

Development tools are not bundled as programs. Notices for embedded Vite helper functions are also included in `LICENSES.txt`.

<a id="mitgelieferte-modell--und-datenbestände"></a>

## Bundled models and data

**MobileNetV2 (former image search).** The distribution includes the ONNX graph derived from TorchVision but not the external weights. The graph’s BSD-3-Clause license (Copyright Soumith Chintala 2016) is included in `backend/models/visual-assets/LICENSE`. The former image search used TorchVision’s `IMAGENET1K_V2` checkpoint (`7ebf99e0.pth`). The BSD license for the TorchVision code does not establish rights to the weights or training data; [TorchVision explicitly notes that separate terms may apply](https://docs.pytorch.org/vision/0.22/models.html#general-information-on-pre-trained-weights).

**SigLIP 2 Base Patch16 224 (image similarity and content search).** The [pinned Google model card](https://huggingface.co/google/siglip2-base-patch16-224/tree/75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2) lists Apache-2.0. The INT8 package is not part of the installers. The project distributes it as a separate GitHub Release Asset, which users can choose to download from GitHub. The verified archive contains the Apache-2.0 license text and notices identifying Google, the downstream Timich ONNX export and PeopleGallery’s quantization. Changes to the intermediate export require a separate check of its licensing and provenance. See [model-assets/README.md](model-assets/README.md).

**Map and relief data.**

- Natural Earth (land, boundaries, countries, lakes, rivers, places, shaded relief and print relief under `frontend/public/map/print-relief/`): public domain. [Terms of use](https://www.naturalearthdata.com/about/terms-of-use/)
- NASA Blue Marble Next Generation (`world-satellite.webp`): imagery from the NASA Earth Observatory (Reto Stöckli, NASA Goddard Space Flight Center), usable with attribution. [Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)
- Sources and processing: `frontend/src/components/map/world-land.LICENSE.md`.

**Online map tiles (optional, once enabled).**

- OpenFreeMap vector tiles use data from OpenStreetMap contributors (ODbL) and the OpenMapTiles schema. [OpenFreeMap](https://openfreemap.org/tos/) · [OpenStreetMap](https://www.openstreetmap.org/copyright)
- EOX Terrain Light: terrain map from EOX using data from OpenStreetMap contributors and other sources. [EOX sources and attribution](https://maps.eox.at/#data)
- EOxCloudless (EOX IT Services GmbH, modified Copernicus Sentinel data from 2016 and 2017, CC BY 4.0). [EOxCloudless](https://cloudless.eox.at/documentation/faq) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Attribution appears on the map and in exported images.

**Photos in the README and documentation.** Sources are listed in the [photo credits](docs/screenshots/photo-credits.md). Rights in the photograph and the rights of identifiable people must be assessed separately. A photograph marked as public domain does not grant blanket permission to use a person’s name or likeness, or to use it for advertising.

<a id="opencv-zoo-für-die-lokale-gesichtserkennung"></a>

## OpenCV Zoo for local face recognition

On request, PeopleGallery downloads two unmodified model files from OpenCV Zoo. No images are sent as part of this download. The published licensing information is documented in each model’s directory.

- [YuNet](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet) · `face_detection_yunet_2026may.onnx` · MIT · Copyright (c) 2020 Shiqi Yu
- [SFace](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface) · `face_recognition_sface_2021dec.onnx` · Apache License 2.0

The license texts for both models appear at the end of this file.

<a id="insightface-und-das-gesichtsmodell-buffalo_l"></a>

## InsightFace and the `buffalo_l` face model

PeopleGallery uses the [InsightFace](https://github.com/deepinsight/insightface) library. The library code is licensed under the MIT License.

PeopleGallery does **not** distribute the pretrained `buffalo_l` weights. The current version neither downloads them nor supports their installation or use. The [InsightFace license notice](https://github.com/deepinsight/insightface#license) restricts the public release to noncommercial research, regardless of whether the download is automatic or manual. Private photo management does not automatically qualify as research. For other uses, clarify the appropriate permission with InsightFace (`recognition-oss-pack@insightface.ai`). PeopleGallery’s MIT License does not apply to the weights.

PeopleGallery verifies downloaded weights against pinned SHA-256 values.

<a id="nvidia-cuda-laufzeitbibliotheken"></a>

## NVIDIA CUDA runtime libraries

The Windows installer and Ubuntu package include these libraries so GPU acceleration works without a separate installation. The proprietary NVIDIA license terms (NVIDIA Software License Agreement or CUDA Toolkit EULA, as applicable) apply, not the MIT License. The packages are `nvidia-cuda-runtime-cu12`, `nvidia-cuda-nvrtc-cu12`, `nvidia-nvjitlink-cu12`, `nvidia-cublas-cu12`, `nvidia-cufft-cu12`, `nvidia-curand-cu12` and `nvidia-cudnn-cu12`. The graphics driver is not included. The installer includes the packages’ `License.txt` files (see “Bundled license texts”); each listed wheel was verified to contain a `License.txt`. [CUDA Toolkit EULA](https://docs.nvidia.com/cuda/eula/index.html)

The accompanying texts alone do not establish permission to redistribute every bundled file. The terms for the specific version used and the redistributable files listed in those terms govern. For cuDNN this includes its [separate license terms](https://docs.nvidia.com/deeplearning/cudnn/latest/reference/sla.html).

## OpenVINO

On Windows, the OpenVINO runtime (`openvino.dll`, device plugins, frontends and Intel TBB) comes from the `onnxruntime-ep-openvino` wheel, not from the `openvino` package (see `packaging/windows/openvino_runtime.py`). The wheel metadata specifies the **MIT License** (verified against Windows wheel 1.8.1); the wheel does not contain its own license file. The Ubuntu wheel is reported to have the same structure but was not examined (not verified). The OpenVINO project is licensed under Apache-2.0 ([OpenVINO on PyPI](https://pypi.org/project/openvino/), verified), and Intel TBB is licensed under Apache-2.0 (not verified). It has **not been verified** that every library in the wheel, such as the NPU compiler libraries, is also licensed under Apache-2.0. Both components are included for acceleration on Intel hardware. [OpenVINO](https://github.com/openvinotoolkit/openvino) · [onnxruntime-ep-openvino](https://pypi.org/project/onnxruntime-ep-openvino/)

## OpenCV Zoo · face_detection_yunet

```text
MIT License

Copyright (c) 2020 Shiqi Yu <shiqi.yu@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## OpenCV Zoo · face_recognition_sface

```text

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```
