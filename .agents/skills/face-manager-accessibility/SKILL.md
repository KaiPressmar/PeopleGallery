---
name: face-manager-accessibility
description: Implement or audit accessibility behavior in PeopleGallery controls and workspaces, including keyboard navigation, focus, and English and German accessible names.
---

# PeopleGallery Accessibility

- Prefer native controls with role, name and state that match the actual action.
  Localize labels, icon-only names, descriptions and errors in the feature's
  paired [English and German catalogs](../../../frontend/src/i18n). Run the
  [i18n tests](../../../frontend/tests/i18n.test.cjs) for key and interpolation
  parity; also inspect the resulting names in the UI because parity alone
  cannot verify their meaning or associations.
- Reuse [DialogFrame](../../../frontend/src/components/shared/DialogFrame.tsx)
  for standard modals and [useModalFocus](../../../frontend/src/hooks/useModalFocus.ts)
  for specialized ones. Test initial focus, both Tab directions, topmost-layer
  Escape and focus restoration to the opener or a meaningful fallback. Do not
  default focus to the destructive action.
- For menus that use arrow navigation, reuse [menuKeyboard](../../../frontend/src/components/shared/menuKeyboard.ts).
  Do not steal keys from native inputs. Verify focus is visible and distinct
  from selection and that hidden workspaces are unreachable by keyboard.
- For background tasks, announce meaningful transitions without reading every
  progress tick or moving focus. Distinguish keyboard and accessibility-tree
  checks from actual screen-reader results; state what was not tested.
- Exercise the affected task by keyboard at a compact width and with increased
  text size. Apply the [UI guidelines](../../../docs/ui-guidelines.md); use the
  [UI-review skill](../face-manager-ui-review/SKILL.md) for whole-screen acceptance.
