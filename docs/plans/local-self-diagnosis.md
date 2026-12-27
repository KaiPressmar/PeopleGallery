# Local self-diagnosis

## Goal and boundaries

Keep photo search working without asking people to maintain an index. Explain recurring problems in Settings with a short, local summary. There is no receiver, telemetry preference, analytics identifier, network probe, upload queue or reporting account. No diagnostic work should load a model, open an original or require a connection. Existing application features such as updates remain independent.

## Implementation sequence

1. Start a single low-priority worker through the existing library readiness gate. Delay the first pass, yield to interactive work and imports, stop with the other workers. Keep only the latest codes and search cursor in memory for the active library. Discard these on library replacement. A settings request reads a snapshot and cannot start work.
2. Check library availability and schema compatibility. This is a bounded access check. It cannot certify integrity. Defer on contention. Never initialize, migrate, replace, vacuum or restore a database as a repair.
3. Walk locations in ID order in pages of 512, computing the same normalized keys as the search writer. Limit each transaction to 32 changes. Recheck readiness, identity and source columns and compare both previous keys. Invalidate cached queries after commit. Continue on subsequent idle ticks. Restart a completed pass after 30 minutes. Restarting the process safely repeats the scan.
4. Reuse managed preview cleanup. Respect unlimited and unreadable policies. Surface the outcome under the same policy revision and retry transient failures at a bounded rate. Do not remove unrecognized files or grow the configured budget.
5. Refresh passive signals about a minute apart while idle. Evaluate hardware fallback, inference time, repeated import problems and recognition quality separately. Use only comparable observations. Show insufficient evidence as unknown. Leave crash isolation, user configuration, model choices, original files and every human decision intact.
6. In Settings under Data and maintenance, show actionable exceptions first and keep details optional. Provide German and English labels, keyboard access and a compact layout. Build a report from fixed labels, codes and the app version. Exclude library identity, filenames, paths, images, identifiers, stack traces and raw logs. Copy or save only on explicit request.
7. Validate with temporary databases, contention, simulated replacement, a second repair pass, policy changes, privacy canaries and public example data in desktop and compact layouts. Check the full suite before merging to develop.

## Independent design review

The review identified competing startup recovery, an existing NULL-key backfill, preview policy races, unsafe automatic retry of isolated imports and misleading performance comparisons. Keep startup recovery authoritative. Cover stale non-null keys during normal operation. Take the library identity fence before the SQLite writer, close reads before waiting and publish only for the current identity. Use the existing cleanup scheduler and file identity checks. Leave quarantined work alone and avoid synthetic GPU benchmarks. A warning is a reason to investigate, never permission to erase a library or retrain on guesses.

## Rollback and limits

No new database migration or external service is required. Removing the worker leaves normalized search keys usable by existing readers. Search coverage is eventually consistent during concurrent edits. Diagnostics may stay pending during long imports. Cache cleanup reflects the most recent managed sweep. Performance observations describe local workloads and cannot establish the cause of a slowdown.

## Decision criteria and implementation review

- Report a hardware fallback only after a failed provider attempt. A supported CPU setup is normal. Do not initialize optional hardware to obtain a result.
- Keep up to 24 short timing windows per model in memory, grouped by library, provider, pixel-count range and number of faces. Compare eight recent successful inferences with the median of the first eight. All eight must take at least one second and three times the baseline. A 15-minute gap resets the window. This does not compare app releases.
- Read at most 257 recent crash records. Warn at the existing isolation threshold. When coverage is incomplete and no match is found, leave the result unknown.
- Compare automatic validation against an earlier reference only for the same embedding space, validation face and person labels and pair count. Keep the sample digest and reference error count in the existing local quality record. Require at least two extra errors and a change of one percentage point. Manual profiles and stale generations remain unassessed. This is a sample comparison, not a population accuracy estimate.
- Retry failed preview sweeps after a five-minute cooldown when the scheduler has no outstanding work. Respect the existing scheduler's follow-up for over-budget caches.

The independent implementation review found three edge cases. Skip malformed and oversized location fields, flag the search for review and continue with later rows. Keep a partial scan in progress until its final page. Expire the preview repair notice after 30 minutes. Regression tests exercise all three cases.
