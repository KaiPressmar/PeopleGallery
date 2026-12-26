<a id="desktop-performance-messen"></a>

# Measuring desktop performance

Separate frontend response, backend startup, import throughput and inference. These measurements do not establish that one implementation language is faster for the product.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/reviews/desktop-performance.md)

<a id="wiederholbarer-browserlauf"></a>

## Repeatable browser benchmark

Run `./scripts/benchmark-desktop.sh > desktop-benchmark.json` with `NODE_PATH` and `PLAYWRIGHT_BROWSERS_PATH` pointing to the same external tools used by the UI checks. The production frontend talks to a real FastAPI process on a free local port, using a temporary library of 85 synthetic JPEGs. Use `DESKTOP_BENCHMARK_LARGE=1` for the larger trip fixture, `DESKTOP_BENCHMARK_SAMPLES` for sample count and `DESKTOP_BENCHMARK_REVISION` for source archives. Cold timing starts at navigation after backend startup, not process launch. After warm-up, 20 samples include Playwright and two animation frames. Stop at first decoded preview, a wheel movement over 300 px, the expected sole filename match, or the decoded original opened with Enter. Repeat complete runs on the same host; a single scroll step is not scrolling FPS.

<a id="vergleich-in-der-cloud"></a>

### Cloud comparison

December 8, 2026: baseline `f6dc966` against the desktop revision on Linux x64, AMD EPYC 9V74, four logical CPUs, headless Chromium 156.0.8078.79, 1280 × 800. Warm p50/p95 before → after, in ms: scroll 82.8/100.0 → 99.4/100.6; filename search 66.3/128.3 → 66.7/122.4; open photo 69.5/131.6 → 50.2/85.9. Cold preview: 473.3 → 503.7 ms. Under concurrent builds a ten-sample, 2,920-photo run gave p95 401.1/615.3/817.5 ms respectively. It validates the harness under load, not a controlled comparison of library sizes.

<a id="installierte-anwendung"></a>

## Installed app

Measure the installed Windows and Ubuntu packages on matched machines and record versions, scaling, resolution and power settings. Measure native startup and the first visible preview separately, cold and warm. Record continuous scrolling, long lists and perceived stalls in the installed WebViews; cloud Chromium is not a substitute.

<a id="import-und-entscheidung-über-python-rust-oder-c"></a>

## Import: deciding between Python, Rust and C++

Record active ONNX provider and startup times from `GET /api/runtime`. Compare identical weights, inputs and outputs on CPU and GPU. Profile scheduling, reads, preview creation and rendering independently. If ONNX dominates, compare provider, detector size and threads first. Consider a small native prototype only for a repeatably significant Python bottleneck; include packaging and CPU fallback costs.

<a id="kleiner-cpu-import-in-der-cloud"></a>

### Small cloud CPU import

With verified InsightFace weights and `CPUExecutionProvider`, a 400-photo QA library imported four new photos/faces in 6.39 s, of which 2.45 s was ONNX session creation. The next folder had five photos including a duplicate and took 3.25 s with the loaded model. Different inputs prevent attributing the difference entirely to warm-up.

<a id="stichprobe-zur-gesichtserkennung"></a>

### Face recognition sample

After warm-up, the two public QA portraits of Eileen Collins and Grace Hopper were each processed ten times with a 1024 × 1024 detector. Of 21.57 s in `FaceModel.detect_and_embed`, 21.32 s (98.8%) was inside ONNX Runtime. Porting the Python call wrapper was not a priority on this evidence. The sample excludes file I/O, previews, import planning and rendering.
