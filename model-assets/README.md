# Optionale Modelle für Face Manager

Bildähnlichkeit und Inhaltssuche verwenden SigLIP 2 Base Patch16 224 in der blockweise quantisierten INT8-Variante. Das Archiv enthält die Apache-2.0-Lizenz, Herkunft und Details der Quantisierung. Weitere Modelldaten werden beim Installieren anhand der Prüfsummen aus der App verifiziert.

| Archiv                                       |     Bytes | SHA-256                                                            |
| -------------------------------------------- | --------: | ------------------------------------------------------------------ |
| siglip2-base-224-block-int8-124a5ea25819.zip | 377366538 | `124a5ea25819f276ac9cd1cfe43a82a73e5c14f7f171b5841378a8e2014e320d` |

Das [geprüfte ZIP](https://github.com/KaiPressmar/face-manager/releases/download/models-siglip2-124a5ea25819/siglip2-base-224-block-int8-124a5ea25819.zip) ist ein eigenständiges GitHub Release Asset. Die Installer enthalten keine Gewichte. Beim Wechsel der Quelle bleiben Archiv, Encoderkennung und Suchdaten unverändert. Ältere App-Versionen greifen noch auf Git LFS zu.

Der [Modellkatalog](../backend/models/model_catalog.py) enthält auch die zwei direkt vom OpenCV-Projekt bezogenen Dateien für die Gesichtserkennung. Die App prüft Größe und SHA-256 vor der Installation. Installation und Reparatur verwenden ausschließlich diese Quellen. Die lokale Nutzung geprüfter Modelle erfordert keinen erneuten Abruf. Bei einer neuen Paketversion die Prüfsummen, Lizenzhinweise und Kompatibilität der Merkmale prüfen und die neueste App-Version auf GitHub unverändert lassen.

Die Modellkarte der referenzierten Google-Revision nennt Apache-2.0. Das hier bereitgestellte Archiv enthält den Lizenztext, die Beschreibung der INT8-Änderungen in `quantization.json` und den Herkunftsnachweis des FP32-Zwischenexports in `tokenizer/timich-source-provenance.json`. Bei einem Modellwechsel müssen die Hinweise und Weitergaberechte für die tatsächlich enthaltenen Dateien geprüft werden; der Repository-Lizenztext allein deckt Modellartefakte nicht pauschal ab.

[Google-Modellrevision](https://huggingface.co/google/siglip2-base-patch16-224/tree/75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2) · [Timich-ONNX-Export](https://github.com/rsahara/timich-agent/releases/tag/v0.4.5)
