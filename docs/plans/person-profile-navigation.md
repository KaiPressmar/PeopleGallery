<a id="navigation-im-personenbereich"></a>

# Navigating a person’s profile

This plan supplements the [people workspace review](../reviews/people-workspace.md). The directory is for finding or switching people; the profile is for working with one person’s photos and faces.

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/person-profile-navigation.md)

<a id="leitfaden"></a>

## Navigation model

Distinguish global navigation, the parent directory and sibling profile workspaces. Use ordinary, deep-linkable links with meaningful names and current-page state. Keep collection context and keyboard focus on return. Do not build a second global navigation system inside the profile.

<a id="befund-am-bestehenden-profil"></a>

## Original problem

General review, person-specific review, face groups and profile management competed with photos. In the 1240 × 800 baseline the first photo began at y=406. Reduced width and height amplified the problem: reaching the photo evidence required scrolling past navigation and actions.

<a id="umsetzungsplan"></a>

## Implementation

Give the three existing routes a shared profile header: „Alle Personen“ leads to the directory; „Fotos“, „Prüfhinweise“ and „Gesichter korrigieren“ switch among this person’s workspaces. Keep the person’s identity visible and retain management access without making it the main task. Mark the active link with `aria-current="page"`. “All people” restores the directory filter; global People opens an unfiltered directory. Keep direct URLs, modified clicks, Back/Forward, remembered scroll/focus, photo return and on-demand loading. Keep “All people” reachable after a profile load failure or deletion.

<a id="unabhängiges-review"></a>

## Review and acceptance

A route must retain the right person and any narrower review context. Test direct entry, Back and Forward, repeated navigation, focus restoration and narrow-window reflow. Controls must remain reachable without covering the evidence or shifting focus into an unrelated workspace.

<a id="ergebnis-im-testfenster"></a>

## Recorded browser result

In the same Chromium fixture, the first photo moved to y=247 at 1240 × 800, y=372 at 390 × 844 and y=432 at 320 × 568. The smallest view showed the first 136 pixels of photo content. These are fixture measurements, not a native-window or assistive-technology certification.
