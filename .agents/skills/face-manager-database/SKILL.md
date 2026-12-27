---
name: face-manager-database
description: >
  Change PeopleGallery's SQLite queries, write transactions, versioned library
  schema, or database backup and restore behavior.
---

# Library database

- Use the existing connection path. [connection.py](../../../backend/db/connection.py)
  configures WAL, foreign keys, busy timeouts and SQL functions; opening a
  connection is separate from initialization and recovery.
- Add a new numbered step in [migrations.py](../../../backend/db/migrations.py)
  above the idempotent baseline in [schema.py](../../../backend/db/schema.py).
  Do not rewrite an existing step. Preserve refusal of newer schemas and the
  pre-migration backup of existing libraries before baseline repairs or upgrades.
  A migration's changes and version update commit together or roll back together.
- Keep the write transaction short: compute or do filesystem work before taking
  the writer slot where possible, then recheck mutable inputs before committing.
  WAL does not provide concurrent writers. Preserve user assignments, rejections,
  separations, confirmations, and applicable undo records through backfills or repair.
- For query changes compare plans with `EXPLAIN QUERY PLAN` on realistic data.
  Verify stable page boundaries when sort values tie and measure write costs
  before retaining a new index.
- On isolated libraries, choose checks for the failure mode: [schema versioning](../../../backend/tests/test_schema_versioning.py)
  for fresh, older, newer and failed migration cases, [restore](../../../backend/tests/test_database_restore.py)
  for replacement, or [write contention](../../../backend/tests/test_interactive_write_contention.py)
  for writer latency and lock regressions.
