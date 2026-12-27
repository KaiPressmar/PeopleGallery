---
name: face-manager-performance
description: Diagnose PeopleGallery latency, memory or throughput regressions and verify optimizations on comparable workloads. Not for recognition accuracy or routine UI acceptance.
---

# Measure the affected operation

Define the start and visible end of the slow action. Separate browser rendering,
API and SQLite time, thumbnail decoding and model inference before choosing a fix.
Hold conditions constant except for the variable under test: machine, fixture,
model, provider, viewport and background workload. Record revisions and local changes.

- For desktop interactions, run [benchmark-desktop.sh](../../../scripts/benchmark-desktop.sh)
  from the repository root. Match `DESKTOP_BENCHMARK_SAMPLES` on both runs;
  set `DESKTOP_BENCHMARK_LARGE=1` for the larger journey fixture. Repeat launches
  to compare first preview separately from warm per-phase p50/p95. First preview
  does not imply a cold OS cache. Report sample counts, not just percentiles.
- For large-library failures, reproduce with [check-ui-scale.sh](../../../scripts/check-ui-scale.sh)
  and the same `--size medium` or `--size large`. A passing workflow is not a
  timing result. For memory growth, repeat open/close cycles and compare retained
  and peak memory of the affected process after the same idle interval.
- For a slow query inspect its plan and row counts on representative data. For
  indexing measure items per second alongside foreground responsiveness. Check
  [quality](../face-manager-ai-quality/SKILL.md) if the work or results change.

Report before/after values, units, variation and trade-offs. If noise dominates,
the workload changed or no baseline exists, label the improvement unproven.
