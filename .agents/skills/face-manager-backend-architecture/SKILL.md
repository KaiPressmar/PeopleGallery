---
name: face-manager-backend-architecture
description: >
  Design or implement PeopleGallery backend changes that cross route, domain,
  or worker ownership boundaries in the FastAPI desktop application.
---

# Backend architecture

- Trace the actual entry point through its owning service to the write,
  cache invalidation and notifications that callers observe. Preserve the HTTP,
  event and retry contracts unless the task changes them.
- Keep new routes in dependency-injected router factories, such as
  [image renames](../../../backend/api/image_renames.py), and domain rules in
  focused services. Wire dependencies in [app.py](../../../backend/app.py)
  without adding domain logic to it or to [storage.py](../../../backend/services/storage.py).
  If a dependency moves, patch it in tests where it is looked up at call time.
- Validate input and access scope at the route boundary. Map domain failures to
  the established response shape; test invalid requests and retries after a
  partial failure without repeating completed writes.
- Follow the existing worker lifecycle. [Worker startup](../../../backend/services/library_worker_start.py)
  waits for recovery and rechecks under the library writer lock. For cached or
  background results, use the [library epoch](../../../backend/services/library_epoch.py)
  to fence publication across library replacement; a normal edit is not a swap.
  Check scheduler readiness outside the epoch guard and take the guard before
  the SQLite writer slot when identity must remain stable.
- Start with a single domain boundary that can be verified through its callers.
  For broader refactoring, see the [backend architecture decision](../../../docs/reviews/backend-architecture-2026-12.md)
  for direction, then verify its historical observations against the current tree.
