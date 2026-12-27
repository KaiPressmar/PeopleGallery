"""Trusted download metadata. Transport changes never change an embedding space."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Artifact:
    url: str
    size: int
    sha256: str
    license_id: str
    redirect_host: str


_MEDIA = "media.githubusercontent.com"
_OPENCV = f"https://{_MEDIA}/media/opencv/opencv_zoo/48b10fa505aeb51fbd127fc60a5c660040e823b7/models"
OPENCV = {
    "detection": Artifact(
        f"{_OPENCV}/face_detection_yunet/face_detection_yunet_2026may.onnx",
        229738,
        "ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0",
        "MIT",
        _MEDIA,
    ),
    "recognition": Artifact(
        f"{_OPENCV}/face_recognition_sface/face_recognition_sface_2021dec.onnx",
        38696353,
        "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79",
        "Apache-2.0",
        _MEDIA,
    ),
}
OPENCV_SHA256 = {key: item.sha256 for key, item in OPENCV.items()}
# Numeric IDs keep the verified siglip2-base-224-block-int8-124a5ea25819.zip
# asset independent of the repository name.
SIGLIP = Artifact(
    "https://api.github.com/repositories/1261113380/releases/assets/948144072",
    377_366_538,
    "124a5ea25819f276ac9cd1cfe43a82a73e5c14f7f171b5841378a8e2014e320d",
    "Apache-2.0",
    "release-assets.githubusercontent.com",
)
