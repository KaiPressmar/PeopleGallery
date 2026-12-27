---
name: face-manager-frontend-testing
description: Write or repair PeopleGallery frontend regression tests with Node test files and Playwright workflow fixtures. Not for choosing release or platform validation gates.
---

# PeopleGallery Frontend Testing

- For pure logic, follow the existing [Node tests](../../../frontend/tests):
  `node:test`, `node:assert/strict`, and [load-typescript.cjs](../../../frontend/tests/load-typescript.cjs)
  for TypeScript modules. Run the relevant file with
  `node --test frontend/tests/<name>.test.cjs` from the repository root.
- For navigation, DOM interaction or responsive layout, extend the closest
  `*-flow.cjs` case used by [browser-smoke.cjs](../../../frontend/tests/browser-smoke.cjs).
  Reuse its page setup and shared [browser guards](../../../frontend/tests/browser-guards.cjs).
  Prefer role and name locators in the fixture's language and wait for an
  observable state rather than a fixed delay. Mock only where the test needs
  a state the fixture cannot provide, such as a deliberately failed response.
- Run browser workflows through [check-ui.sh](../../../scripts/check-ui.sh)
  with its isolated [library fixture](../../../scripts/ui-fixture.py), not a
  live library. Assert the visible outcome and, for mutations, the expected
  scope or persistence rather than merely the click or request.
- Reproduce the regression before the fix where possible. For localized changes,
  run [catalog checks](../../../frontend/tests/i18n.test.cjs) and exercise the
  affected state in both languages; matching keys do not catch clipped labels.
  Compare screenshots with the same fixture, theme, viewport and zoom.
- Use [check-all.sh --frontend](../../../scripts/check-all.sh) for lint, unit
  tests, type checking and both builds. The [validation skill](../face-manager-validation/SKILL.md)
  owns handoff checks and platform coverage.
