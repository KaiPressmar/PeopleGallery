# Hinweise zu Software und Daten von Dritten

Der eigene Quellcode von Face Manager steht unter der [MIT-Lizenz](LICENSE). Die Anwendung nutzt Software, Modelle und Daten von Dritten, die eigenen Bedingungen unterliegen. Diese Datei nennt die wichtigsten Komponenten und ihre Lizenzen. Maßgeblich sind die Bedingungen der konkret verwendeten Dateien und ihrer Quellen.

Die Angaben mit „geprüft“ stammen aus Paketmetadaten, Lizenzdateien, veröffentlichten Wheels bzw. aus `frontend/package-lock.json`. Wo es auf die Quelle ankommt, steht sie in der Spalte „Stand“. Angaben mit „nicht geprüft“ stammen aus der Dokumentation der Projekte und wurden nicht an einem installierten Paket bestätigt. Das Quellinventar (`scripts/inventory-dependencies.py`) enthält die deklarierten Python-Anforderungen und das Frontend-Lockfile, aber keine Liste der tatsächlich gebündelten Python-Paketversionen oder nativen Bibliotheken. Ubuntu-Pakete enthalten mit `/opt/face-manager/bundle-manifest.json` eine separate Liste der eingebauten Python-Paketversionen.

## Python-Laufzeitabhängigkeiten

Quellen: `backend/requirements.txt`, `backend/requirements-desktop-gpu.txt` und `packaging/linux/requirements.txt`.

| Paket | Lizenz | Stand |
| --- | --- | --- |
| aioquic | BSD-3-Clause | geprüft |
| cryptography | Apache-2.0 oder BSD-3-Clause | geprüft |
| fastapi | MIT | geprüft |
| hnswlib | Apache-2.0 | geprüft |
| insightface 0.7.3 (Code) | MIT, siehe Abschnitt zu InsightFace | geprüft (PyPI-Metadaten und README des Pakets) |
| numpy | BSD-3-Clause und weitere (0BSD, MIT, Zlib, CC0-1.0 für gebündelte Teile) | geprüft |
| onnxruntime-gpu | MIT | geprüft (PyPI-Metadaten 1.23.2 und 1.26.0) |
| onnxruntime-ep-openvino | MIT (nur der Plugin-Code; die mitgelieferten OpenVINO-Bibliotheken siehe Abschnitt „OpenVINO“) | geprüft (Wheel-Metadaten 1.8.1 für Windows) |
| opentelemetry-api | Apache-2.0 | geprüft |
| pillow | MIT-CMU | geprüft |
| psutil | BSD-3-Clause | geprüft |
| pywebview | BSD-3-Clause | geprüft (PyPI-Metadaten 5.4) |
| tokenizers | Apache-2.0 | geprüft |
| uvicorn | BSD-3-Clause | geprüft |
| PyInstaller (nur Windows-Build) | GPL-2.0-or-later mit Sonderausnahme, die die Nutzung zum Erstellen und Verteilen auch nicht-freier Programme erlaubt. Der Bootloader im Installer fällt unter diese Ausnahme. | geprüft (PyPI-Metadaten 6.22.3) |

Wichtige mitgelieferte Folgeabhängigkeiten: starlette (BSD-3-Clause), pydantic (MIT), onnx (Apache-2.0), scipy (BSD-3-Clause, geprüft: PyPI-Metadaten), scikit-image (BSD-3-Clause, geprüft: PyPI-Metadaten), requests (Apache-2.0), protobuf (BSD-3-Clause), ml_dtypes (Apache-2.0), typing_extensions (PSF-2.0), websockets (BSD-3-Clause), httptools (MIT), uvloop (MIT oder Apache-2.0), watchfiles (MIT), PyYAML (MIT), python-dotenv (BSD-3-Clause), click (BSD-3-Clause), h11 (MIT), anyio (MIT). Die vollständige Liste liefert der Paketinventar-Lauf.

Weitere Folgeabhängigkeiten von InsightFace 0.7.3 (geprüft an `setup.py` des Pakets und den PyPI-Metadaten der genannten Versionen):

| Paket | Lizenz | Enthalten in |
| --- | --- | --- |
| opencv-python-headless (OpenCV-Python) | Apache-2.0; das Wheel bringt FFmpeg und weitere Bibliotheken unter LGPL (Version 2.1 bzw. 3.0 je nach Bibliothek, laut `LICENSE-3RD-PARTY.txt`) und libvpx (BSD-3-Clause) als getrennte, austauschbare Shared Libraries mit | Windows und Ubuntu |
| albumentations 2.0.x (inkl. albucore) | MIT | Windows und Ubuntu (wird beim Import von `insightface.app` geladen) |
| tqdm | MPL-2.0 und MIT | Windows und Ubuntu |
| certifi (über requests) | MPL-2.0 | Windows und Ubuntu |
| matplotlib | Matplotlib-Lizenz (PSF-basiert) | Ubuntu (im privaten Paketverzeichnis); unter Windows nur, falls importiert |
| scikit-learn | BSD-3-Clause | Ubuntu; unter Windows nur, falls importiert |
| prettytable | BSD-3-Clause | Ubuntu; unter Windows nur, falls importiert |
| cython (nur Build-Abhängigkeit von InsightFace) | Apache-2.0 | Ubuntu (im privaten Paketverzeichnis); wird nicht ausgeführt |
| easydict | LGPL-3.0 | Ubuntu (im privaten Paketverzeichnis, als lesbarer und austauschbarer Python-Quelltext); wird von Face Manager nicht importiert |

Nur Windows (Abhängigkeiten von pywebview 5.4, geprüft an den PyPI-Metadaten): bottle (MIT), proxy_tools (MIT), pythonnet (MIT), clr_loader (MIT, geprüft an der Lizenzdatei im Wheel 0.3.1).

Hinweis zu albumentations: InsightFace 0.7.3 verlangt `albumentations` ohne Versionsgrenze. Die Release-Anforderungen begrenzen es auf `<2.1` (MIT). Der Nachfolger AlbumentationsX steht unter AGPL-3.0, und `scripts/check-python-dependencies.py` bricht ab, wenn er installiert ist.

Die enthaltenen Versionen können sich zwischen Releases ändern. Die Lizenztexte der tatsächlich enthaltenen Pakete liegen der App bei (siehe „Mitgelieferte Lizenztexte“).

## Mitgelieferte Lizenztexte

Die Installer legen die Lizenzdateien der enthaltenen Python-Pakete (aus den `*.dist-info`-Ordnern) ab, darunter die NVIDIA-Lizenztexte `License.txt` sowie `LICENSE.txt` und `LICENSE-3RD-PARTY.txt` von OpenCV:
- Windows: `<Installationsordner>\_internal-<Version>\licenses\<Paket>-<Version>\`
- Ubuntu: `/usr/share/doc/face-manager/third-party/<Paket>-<Version>/`

**MPL-2.0-Komponenten (certifi, tqdm)** werden unverändert verwendet. Ihr Quelltext ist auf den Projektseiten verfügbar: [certifi](https://pypi.org/project/certifi/) · [tqdm](https://github.com/tqdm/tqdm).

**LGPL-Komponenten** (FFmpeg und weitere Bibliotheken im OpenCV-Wheel, auf Ubuntu zusätzlich easydict) werden unverändert eingebunden. Die Bibliotheken im OpenCV-Wheel liegen als eigene Shared Libraries bei; easydict liegt auf Ubuntu als Python-Quelltext vor. Allgemeine Links zu Upstream-Quellen ersetzen nicht den Nachweis für die tatsächlich weitergegebenen Binärdateien: Für jedes Release sind die genauen Bibliotheken und Versionen, der passende Quelltext einschließlich Änderungen und Build-Konfiguration sowie die Bedingungen der jeweils geltenden LGPL-Fassung zu prüfen. Das betrifft auch Austauschbarkeit und Reverse Engineering für das Debugging geänderter Bibliotheken. [FFmpeg-Lizenzhinweise und Checkliste](https://ffmpeg.org/legal.html) · [opencv-python](https://github.com/opencv/opencv-python/releases) · [easydict](https://github.com/makinacorpus/easydict).

## Frontend-Laufzeitabhängigkeiten

Desktop und öffentliche WLAN-Startseite liefern im Build eine `LICENSES.txt` mit der Projektlizenz und den vollständigen Lizenztexten der tatsächlich enthaltenen npm-Komponenten. Bei der WLAN-Startseite steht die Datei direkt neben der Startseite. Die Desktop-Pakete enthalten sie neben der gebauten App-Oberfläche.

| Paket | Lizenz |
| --- | --- |
| react | MIT |
| react-dom | MIT |
| react-masonry-css | MIT |
| qrcode-generator | MIT |
| scheduler (von react-dom) | MIT |

Entwicklungswerkzeuge werden nicht als Programme mitgeliefert. Lizenzhinweise für eingebettete Vite-Hilfsfunktionen stehen ebenfalls in `LICENSES.txt`.

## Mitgelieferte Modell- und Datenbestände

**MobileNetV2 (frühere Bildsuche).** Mitgeliefert ist der aus TorchVision abgeleitete ONNX-Graph ohne die externen Gewichte. Für den Graphen liegt BSD-3-Clause (Copyright Soumith Chintala 2016) in `backend/models/visual-assets/LICENSE` bei. Die frühere Bildsuche verwendete den TorchVision-Checkpoint `IMAGENET1K_V2` (`7ebf99e0.pth`). Die BSD-Lizenz des TorchVision-Codes ist kein Nachweis für die Rechte an den Gewichten oder Trainingsdaten; [TorchVision weist ausdrücklich auf gesonderte Bedingungen hin](https://docs.pytorch.org/vision/0.22/models.html#general-information-on-pre-trained-weights).

**SigLIP 2 Base Patch16 224 (Bildähnlichkeit und Inhaltssuche).** Die [fest referenzierte Google-Modellkarte](https://huggingface.co/google/siglip2-base-patch16-224/tree/75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2) nennt Apache-2.0. Das INT8-Paket ist nicht Bestandteil der Installer, wird aber vom Projekt als eigenes GitHub Release Asset weitergegeben und auf Wunsch von GitHub geladen. Das geprüfte Archiv enthält den Apache-2.0-Lizenztext sowie Hinweise zu Google, zum nachgelagerten Timich-ONNX-Export und zur Quantisierung durch Face Manager. Die Lizenz- und Herkunftskette des Zwischenexports ist bei Änderungen gesondert zu prüfen. Details stehen in [model-assets/README.md](model-assets/README.md).

**Karten- und Reliefdaten.**
- Natural Earth (Land, Grenzen, Länder, Seen, Flüsse, Orte, Schummerung, Druckrelief unter `frontend/public/map/print-relief/`): gemeinfrei. [Nutzungsbedingungen](https://www.naturalearthdata.com/about/terms-of-use/)
- NASA Blue Marble Next Generation (`world-satellite.webp`): Bildmaterial der NASA Earth Observatory (Reto Stöckli, NASA Goddard Space Flight Center), nutzbar mit Quellenangabe. [Richtlinien](https://www.nasa.gov/nasa-brand-center/images-and-media/)
- Herkunft und Verarbeitung: `frontend/src/components/map/world-land.LICENSE.md`.

**Online-Kartenkacheln (optional, nach Aktivierung).**
- OpenFreeMap-Vektorkacheln mit Daten der OpenStreetMap-Mitwirkenden (ODbL) und dem OpenMapTiles-Schema. [OpenFreeMap](https://openfreemap.org/tos/) · [OpenStreetMap](https://www.openstreetmap.org/copyright)
- EOX Terrain Light: Geländekarte von EOX mit Daten der OpenStreetMap-Mitwirkenden und weiteren Quellen. [EOX-Quellen und Namensnennung](https://maps.eox.at/#data)
- EOxCloudless (EOX IT Services GmbH, geänderte Copernicus-Sentinel-Daten 2016 und 2017, CC BY 4.0). [EOxCloudless](https://cloudless.eox.at/documentation/faq) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Die Namensnennung erscheint in der Karte und in exportierten Bildern.

**Fotos in README und Dokumentation.** Quellen stehen in den [Bildnachweisen](docs/screenshots/photo-credits.md). Die Rechte am Foto und die Rechte erkennbarer Personen sind getrennt zu beurteilen; ein als gemeinfrei ausgewiesenes Bild ist keine generelle Freigabe zur Namens-, Porträt- oder Werbenutzung.

## OpenCV Zoo für die lokale Gesichtserkennung

Face Manager lädt auf Wunsch zwei unveränderte Modelldateien von OpenCV Zoo. Bilder werden dafür nicht übertragen. Der veröffentlichte Lizenzstand ist unter den jeweiligen Modellordnern dokumentiert.

- [YuNet](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_detection_yunet) · `face_detection_yunet_2026may.onnx` · MIT · Copyright (c) 2020 Shiqi Yu
- [SFace](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/face_recognition_sface) · `face_recognition_sface_2021dec.onnx` · Apache License 2.0

Die Lizenztexte für beide Modelle sind am Ende dieser Datei enthalten.

## InsightFace und das Gesichtsmodell `buffalo_l`

Face Manager verwendet die Bibliothek [InsightFace](https://github.com/deepinsight/insightface). Der Bibliotheks-Code steht unter der MIT-Lizenz.

Die vortrainierten Gewichte `buffalo_l` gehören **nicht** zum Lieferumfang von Face Manager. Die aktuelle Version lädt sie weder herunter noch unterstützt sie deren Installation oder Verwendung. Der [Lizenzhinweis von InsightFace](https://github.com/deepinsight/insightface#license) beschränkt die öffentliche Freigabe auf nichtkommerzielle Forschung, unabhängig davon, ob der Download automatisch oder manuell erfolgt. Private Fotoverwaltung ist nicht automatisch Forschung. Für eine anderweitige Nutzung ist eine passende Freigabe von InsightFace zu klären (`recognition-oss-pack@insightface.ai`). Die MIT-Lizenz von Face Manager gilt nicht für die Gewichte.

Face Manager prüft die heruntergeladenen Gewichte anhand fest hinterlegter SHA-256-Werte.

## NVIDIA-CUDA-Laufzeitbibliotheken

Der Windows-Installer und das Ubuntu-Paket enthalten diese Bibliotheken, damit die Grafikkartenbeschleunigung ohne weitere Installation funktioniert. Sie stehen unter der proprietären NVIDIA-Lizenz (NVIDIA Software License Agreement bzw. CUDA Toolkit EULA) und nicht unter der MIT-Lizenz. Enthaltene Pakete: `nvidia-cuda-runtime-cu12`, `nvidia-cuda-nvrtc-cu12`, `nvidia-nvjitlink-cu12`, `nvidia-cublas-cu12`, `nvidia-cufft-cu12`, `nvidia-curand-cu12` und `nvidia-cudnn-cu12`. Der Grafiktreiber gehört nicht dazu. Die Lizenztexte (`License.txt` aus den Paketen) liegen dem Installer bei, siehe „Mitgelieferte Lizenztexte“ (geprüft: jedes der genannten Wheels enthält eine `License.txt`). [CUDA Toolkit EULA](https://docs.nvidia.com/cuda/eula/index.html)

Die beiliegenden Texte allein belegen keine Freigabe für jede gebündelte Datei. Maßgeblich sind die Bedingungen der tatsächlich verwendeten Version und die darin genannten weiterverteilbaren Dateien, für cuDNN einschließlich der [eigenen Lizenzbedingungen](https://docs.nvidia.com/deeplearning/cudnn/latest/reference/sla.html).

## OpenVINO

Unter Windows stammt die OpenVINO-Laufzeit (`openvino.dll`, Geräte-Plugins, Frontends und Intel TBB) aus dem Wheel `onnxruntime-ep-openvino`, nicht aus dem Paket `openvino` (siehe `packaging/windows/openvino_runtime.py`). Dieses Wheel steht laut Metadaten unter der **MIT-Lizenz** (geprüft am Windows-Wheel 1.8.1); es enthält keine eigene Lizenzdatei. Das Ubuntu-Wheel wurde nicht untersucht; es soll gleich aufgebaut sein (nicht geprüft). Das OpenVINO-Projekt steht unter Apache-2.0 ([openvino auf PyPI](https://pypi.org/project/openvino/), geprüft), und Intel TBB steht unter Apache-2.0 (nicht geprüft). Dass jede im Wheel enthaltene Bibliothek (etwa die NPU-Compiler-Bibliotheken) ebenfalls unter Apache-2.0 steht, ist **nicht geprüft**. Beide Komponenten sind für die Beschleunigung auf Intel-Hardware enthalten. [OpenVINO](https://github.com/openvinotoolkit/openvino) · [onnxruntime-ep-openvino](https://pypi.org/project/onnxruntime-ep-openvino/)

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
