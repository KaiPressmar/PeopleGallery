---
name: face-manager-react-architecture
description: Structure PeopleGallery React features and refactors involving state ownership, async data, workspace navigation, or component boundaries. Not for visual design reviews.
---

# PeopleGallery React Architecture

- Start in the existing feature directory under [components](../../../frontend/src/components).
  Keep view state and feature-specific hooks there; put reusable pure logic in
  [utils](../../../frontend/src/utils). Keep the [app shell](../../../frontend/src/App.tsx)
  responsible for wiring workspaces, not owning their domain state.
- Use [useApiResource](../../../frontend/src/hooks/useApiResource.ts) and
  [requestJson](../../../frontend/src/utils/api.ts) for compatible server reads.
  Key reads by the data they represent, pass through the abort signal, and use
  shared event topics instead of starting another subscription. A new key
  clears stale data; a refresh of the current key preserves it while loading.
- Workspaces can stay mounted when hidden. Pass `active` to effects that should
  stop offscreen and route navigation through [useAppNavigation](../../../frontend/src/hooks/useAppNavigation.ts).
  Capture restorable filters, selection and scroll state through
  [useWorkspaceNavigation](../../../frontend/src/hooks/useWorkspaceNavigation.ts)
  where applicable; keep transient dialogs out of history snapshots.
- Exercise a slow response for photo A after switching to B. Neither stale
  success nor error should replace B. Bind writes to the confirmed IDs, not
  whichever results happen to be visible when the request completes.
- Check the existing callers before changing a hook contract. When behavior is
  shared by the desktop and LAN entry points, verify both builds. For rendered
  composition and styling, use the [design-system skill](../face-manager-design-system/SKILL.md).
