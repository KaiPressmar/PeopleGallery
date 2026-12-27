"""Small, in-memory latency windows for successful primary face inference."""

from collections import OrderedDict, deque
from statistics import median
from threading import Lock
from time import perf_counter

from .library_epoch import get_library_epoch

_WINDOW = 8
_MAX_BUCKETS = 24
_EXPIRY_SECONDS = 900


class InferenceTimings:
    """Compare like workloads on one loaded model, excluding queue and retry time."""

    def __init__(self):
        self._lock = Lock()
        self._buckets = OrderedDict()

    def record(self, epoch, provider, shape, faces, started, finished):
        # Exclude crowds and group nearby input sizes. No photos, identifiers,
        # embeddings, or timing history leave this model instance.
        if faces > 5 or epoch != get_library_epoch():
            return
        key = (epoch, provider, (shape[0] * shape[1]).bit_length(), faces)
        with self._lock:
            samples = self._buckets.get(key)
            if not samples or finished - samples[-1][0] > _EXPIRY_SECONDS:
                samples = self._buckets[key] = deque()
            # Preserve the baseline even when the slowdown lasts many photos.
            if len(samples) == 2 * _WINDOW:
                del samples[_WINDOW]
            samples.append((finished, finished - started))
            self._buckets.move_to_end(key)
            if len(self._buckets) > _MAX_BUCKETS:
                self._buckets.popitem(last=False)

    def status(self, provider):
        now = perf_counter()
        scope = (get_library_epoch(), provider)
        result = "unknown"
        with self._lock:
            for key, samples in self._buckets.items():
                if key[:2] != scope or len(samples) < 2 * _WINDOW or now - samples[_WINDOW][0] > _EXPIRY_SECONDS:
                    continue
                durations = [seconds for _, seconds in samples]
                threshold = max(1.0, 3 * median(durations[:_WINDOW]))
                if all(seconds >= threshold for seconds in durations[_WINDOW:]):
                    return "slow"
                result = "ok"
        return result


def timed_inference(model, provider, infer, image):
    epoch = get_library_epoch()
    started = perf_counter()
    faces = infer(image)
    try:
        model._inference_timings.record(epoch, provider, image.shape, len(faces), started, perf_counter())
    except Exception:
        # Diagnostics must never turn a successful analysis into a failed import.
        pass
    return faces
