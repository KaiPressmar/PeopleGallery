"""Local YuNet detection and five-point SFace alignment on the CPU."""

import hashlib

import cv2
import numpy as np

from ..services.face_model_setup import ModelWeightsInvalid, weight_identity
from .embedding_space import SFACE_SPACE

_MAX_SIDE = 1024
_THRESHOLD = 0.8
_NMS = 0.3


def encode_sface(vector):
    """Preserve unit length and all inner products in the existing 512-float storage layout."""
    vector = np.asarray(vector, dtype=np.float32).reshape(-1)
    norm = np.linalg.norm(vector)
    if vector.size != 128 or not np.isfinite(norm) or norm < 1e-12:
        raise ModelWeightsInvalid("Das Gesichtsmodell liefert ungültige Merkmale.")
    return np.tile(vector / norm * 0.5, 4)


class OpenCVFace:
    """The owning FaceModel serializes use of these mutable OpenCV networks."""

    def __init__(self, weights):
        self.identities = [(path, weight_identity(path.stat())) for path in weights.values()]
        try:
            self.detector = cv2.FaceDetectorYN.create(str(weights["detection"]), "", (320, 320), _THRESHOLD, _NMS)
            self.recognizer = cv2.FaceRecognizerSF.create(str(weights["recognition"]), "")
            self.detector.detect(np.zeros((320, 320, 3), dtype=np.uint8))
            encode_sface(self.recognizer.feature(np.zeros((112, 112, 3), dtype=np.uint8)))
        except cv2.error as error:
            raise ModelWeightsInvalid("OpenCV konnte die Gesichtsmodelle nicht starten.") from error
        self.signature()

    def signature(self):
        if any(weight_identity(path.stat()) != identity for path, identity in self.identities):
            raise ModelWeightsInvalid("Die Gesichtsmodelle wurden nach dem Laden geändert.")
        settings = (SFACE_SPACE, cv2.__version__, _MAX_SIDE, _THRESHOLD, _NMS, "retry320-v1")
        return hashlib.sha256(repr(settings).encode()).hexdigest()

    def _detect(self, image, side):
        h, w = image.shape[:2]
        scale = min(1.0, side / max(h, w))
        width, height = max(1, round(w * scale)), max(1, round(h * scale))
        resized = cv2.resize(image, (width, height), interpolation=cv2.INTER_AREA) if scale < 1 else image
        self.detector.setInputSize((width, height))
        _, rows = self.detector.detect(resized)
        if rows is None:
            return []
        faces = []
        for row in rows:
            if not np.isfinite(row).all():
                continue
            row[:14:2] *= w / width
            row[1:14:2] *= h / height
            x, y, bw, bh = row[:4]
            x1, y1, x2, y2 = np.clip([x, y, x + bw, y + bh], 0, [w, h, w, h]).astype(int).tolist()
            if x2 > x1 and y2 > y1:
                faces.append(((x1, y1, x2, y2), row))
        return faces

    def infer(self, rgb, suggestion_threshold=None):
        if min(rgb.shape[:2]) < 16:
            return [] if suggestion_threshold is None else np.empty((0, 5))
        try:
            image = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
            self.detector.setScoreThreshold(_THRESHOLD if suggestion_threshold is None else suggestion_threshold)
            faces = self._detect(image, _MAX_SIDE)
            # YuNet can miss faces larger than its training range in close-up portraits.
            if not faces and max(image.shape[:2]) > 320:
                faces = self._detect(image, 320)
            if suggestion_threshold is not None:
                return np.asarray([[*box, row[-1]] for box, row in faces], dtype=np.float32).reshape(-1, 5)
            results = []
            for (x1, y1, x2, y2), row in faces:
                crop = self.recognizer.alignCrop(image, row)
                vector = encode_sface(self.recognizer.feature(crop))
                results.append({"bbox": (x1, y1, x2 - x1, y2 - y1), "embedding": vector})
            return results
        except cv2.error as error:
            raise RuntimeError("OpenCV konnte das Foto nicht analysieren.") from error
