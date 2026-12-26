# Open Face Manager on another device

[Original decision record and detailed evidence](https://github.com/KaiPressmar/face-manager/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/wlan-browser-access.md)

**Planning baseline:** [develop, 9 December 2026](https://github.com/KaiPressmar/face-manager/commit/f6dddc23f9be21ef4db1a9e5493584d000b71932). The desktop owns the active library and processes photos. A paired browser can browse, open the map and mark favorites while sharing is active.

### Session scope

Start sharing explicitly. Show the library and requesting device before approval. A photo link selects a starting point, not permission to see just one photo. Distinguish connected browsers from paired but sleeping devices. Revoke each session independently or stop sharing. Terminate streams and clear views on confirmed revocation. Reconcile interrupted favorite writes against the library.

Expose only mobile routes, minimal response fields and derived media on the separate listener. Desktop administration remains on the native bridge. Each browser chooses its own language. Never treat a QR invitation or desktop approval as a substitute for transport protection.

<a id="automatisches-https-im-fritzbox-heimnetz"></a>

### HTTPS bootstrap on a home network

The QR code opens the [static project page](https://kaipressmar.github.io/face-manager/). Connection details and the one-use invitation are in the URL fragment, not the HTTP request. Remove the fragment before connecting. The browser uses direct WebTransport with the session certificate fingerprint. Generate fresh credentials per share. Do not relay photos or library operations through the public host.

Build the mobile bundle with `npm --prefix frontend run build:lan`. Publish only the static entry, without third-party scripts or analytics. Keep it compatible with installed desktop versions. The existing Pages workflow publishes from main or by manual dispatch. The bootstrap is executable code and needs the same integrity controls as an application release.

### Acceptance

Test an unchanged home router, current mobile Safari and Android Chrome, local-network prompts, concurrent clients, revocation and isolated guest Wi-Fi. A direct connection failure must be visible. Check that the network carries private data directly between devices. The isolated [browser flow](../../frontend/tests/lan-browser-flow.cjs) does not replace physical-device acceptance.

<a id="face-manager-auf-einem-anderen-gerät-öffnen"></a>
<a id="empfehlung"></a>
<a id="ablauf-am-rechner-und-am-handy"></a>
<a id="verbundene-geräte"></a>
<a id="funktionsumfang-der-ersten-version"></a>
<a id="technischer-entwurf"></a>
<a id="umsetzung-und-abnahme"></a>
<a id="review-ergebnis"></a>
