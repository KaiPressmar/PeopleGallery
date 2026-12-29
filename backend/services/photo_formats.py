"""Filename extensions and still-image decoding for imported photos."""

SUPPORTED_PHOTO_SUFFIXES = frozenset(
    {".avif", ".bmp", ".gif", ".jfif", ".jpeg", ".jpg", ".png", ".tif", ".tiff", ".webp"}
)

# Full installations include pi-heif. Standalone preview utilities can run
# with Pillow alone and must not advertise HEIC if the decoder is absent.
try:
    from pi_heif import register_heif_opener
except ModuleNotFoundError as error:
    if error.name != "pi_heif":
        raise
else:
    # Only the primary still is needed. Import workers already run in parallel.
    register_heif_opener(decode_threads=1, thumbnails=False, depth_images=False, aux_images=False)
    SUPPORTED_PHOTO_SUFFIXES |= {".heic", ".heif"}
