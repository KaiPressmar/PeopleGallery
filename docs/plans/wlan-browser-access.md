# Open PeopleGallery on another device

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/wlan-browser-access.md)

### Session scope

The desktop owns the active library. Start from the toolbar for the library, or from photo details or a selection to default to those exact IDs. Confirm the scope, the current network and a duration of 15, 30 (UI default) or 60 minutes. Every browser shares the same immutable permissions. Favorites are visible but read-only by default; changing them, names and locations each need explicit opt-in. The server enforces each capability and filters lists, aggregates, media, detail and writes. The initial route does not convey permission. Changing scope means starting a new session.

Scan a one-use invitation within five minutes. Compare the six digits on both screens; the device name is not proof of identity. Each of up to five browsers needs desktop approval. Revoke individually or stop all. A background browser masks content until revalidated. Previously viewed pixels cannot be recalled. Do not promise anonymity: faces, landmarks, filenames and dates can identify people and places even with directory and map turned off.

### Local network consent and lifetime

- Only the native desktop bridge can start the listener. The mobile router cannot invoke the OS helper. Every start rechecks the adapter and session after consent. Network identifiers are comparison keys, not secrets or permanent trust decisions. Stop on observed changes, session lock, suspend, library replacement, expiry or lost supervision. A guest network or administrator policy can still prevent pairing.
- In the Ubuntu package, active UFW on a supported physical private IPv4 subnet (/16 or narrower) offers a temporary exception. Polkit requires an active local administrator confirmation per managed session. The root-owned helper accepts no options. It inspects the invoking installed process, socket owner, inode and current interface. Only after an endpoint handshake does it append a UDP 47835 rule after the existing INPUT rules on a verified UFW drop-policy installation for that interface, subnet and local address. No changes to UFW configuration files, router, default policies or other rules. A prior deny remains authoritative. Missing tools, unsupported configurations and occupied ports must not widen the rule.
- The helper watches the parent and control pipe, refreshes the kernel time limit every 45 seconds and removes its own tagged rules on exit. A killed helper can leave an inert rule after the 90-second UTC cutoff; this limit assumes a correct system clock. A UFW reload can interrupt sharing. Never delete rules by number or infer ownership from a port alone.
- Without managed setup, bind an ephemeral port. The per-user Windows installer does not elevate a user-writable executable. Windows controls its own application prompt and any resulting firewall policy; the app checks for a physical adapter with a Private profile and does not add a persistent rule. This is not a dynamic Windows firewall lease.
- The browser stops automatic retries after repeated failures. Retry after checking the same network and browser permission; use a new invitation if expired or reloaded. Do not claim a firewall block from a timeout alone.

<a id="automatisches-https-im-fritzbox-heimnetz"></a>

### HTTPS bootstrap on a home network

The QR code opens the [static project page](https://kaipressmar.github.io/PeopleGallery/). Connection details and the one-use invitation are in the URL fragment, not the HTTP request. Remove the fragment before connecting. The browser uses direct WebTransport with the session certificate fingerprint. Generate fresh credentials per share. Do not relay photos or library operations through the public host.

Build the mobile bundle with `npm --prefix frontend run build:lan`. Build and deploy only from main, with deployment credentials confined to the deployment job. The current Pages project shares its origin with other projects under the same owner; a dedicated domain requires separate DNS, hosting and coordinated desktop migration. Publish only the static entry, without third-party scripts or analytics. Keep it compatible with installed desktop versions. The existing Pages workflow publishes from main or by manual dispatch. The bootstrap is executable code and needs the same integrity controls as an application release.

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

## Feature branch handoff: private mobile sharing

This is a development checkpoint, not a released installer or a deployed phone page. The [UI review](../reviews/ui-redesign-2026-12.md#implementation-follow-up) records the existing desktop changes; the remaining layout pilots belong to the [UI implementation plan](ui-implementation.md). The [trip evidence review](../reviews/mixed-source-trip-suggestions.md) and its [offline benchmark](../../scripts/benchmark-trip-evidence.py) now include measured results from the desktop implementation. No trip, review or album route is registered in the mobile application.

### Implemented and exercised

- [x] Desktop scope and network confirmation, separate optional capabilities, short sessions and localized copy. Active scopes cannot silently change when a different photo is opened.
- [x] Enforce photo selection and permissions on the server. Test denied reads and writes, scoped metadata, individual revocation and expiry.
- [x] Exercise the real transport with an isolated library and Chromium: full and restricted sessions, retry, background masking and return navigation. Refresh English examples with public data.
- [x] Add Ubuntu package integration and simulated tests for consent, refusal, supervised rule lifetime, interface changes, lock and cleanup. No test creates a host firewall exception.
- [x] Restrict Pages deployment to main and separate build from deployment permissions. A feature push does not update the public client.

### Integration and bootstrap migration

See [OS boundaries, evidence and acceptance matrix](../reviews/lan-platform-validation.md). A desktop start checks the library identity captured on opening the dialog before binding and after consent. Cached JPEGs are decoded and re-encoded for the browser. Exports can contain names and places in filenames, so both grants are required for the basename. Gallery pixels and dates can still identify people. The local Chromium workflow exercised restricted and full shares, foreground revalidation and independent revocation. Desktop consent tests used a simulated bridge.

The client removes the invitation fragment before pairing, rejects framed invitations and adds a connection policy for the validated private endpoint. A new endpoint in the same tab requires a new document. Pairing and resume secrets stay in memory. Browser history can retain navigation IDs and QR readers can retain scanned URLs. Avoid copying invitations into logs or issue reports. A malicious origin could change the code before any client protection runs. The shared Pages origin remains a trust dependency.

1. Provision dedicated DNS, HTTPS and a clean origin with no existing workers or other apps. Serve just the verified static bundle. The [nginx include](../../packaging/lan/isolated-origin.conf) adds response protections unavailable via HTML alone. Verify MIME types, headers and the asset allowlist. Do not send access logs or error reports containing connection details.
2. Restrict Pages environment approvals to reviewed main revisions. Compare the deployed manifest digest to the build summary and verify each asset against it. A checksum on the site alone cannot establish provenance. Keep the prior verified bundle and its source commit available.
3. Exercise both hosts against the compatible desktop versions. Change the compiled desktop bootstrap URL only after staging succeeds. Keep the previous host available for installed clients without a redirect. The transport checks the exact origin. Never accept a URL supplied by a peer.
4. On failure, restore the previous verified bundle on the same origin through a reviewed revert on main. Verify its digest, pairing, refusal, revocation and expiry before resuming rollout. No hosting or DNS change is part of this branch.

### Open work before rollout

1. **Ubuntu system acceptance.** Build and install on 22.04, 24.04 and 26.04 in disposable VMs. Review the privileged helper independently, verify the installed parent identity, Polkit prompts and UFW chain/time support. Check deny precedence, occupied port, refusal, prompt cancellation, network change, sleep, lock, helper/desktop crash, clock changes, upgrade and removal. Compare rule sets before and after; verify expiry and preserve unrelated rules. Confirm that managed setup works without terminal commands. The current explicit system approval is per managed session, not a permanent authorization.
2. **Windows parity.** Test private/public/domain profiles and policy denial on a Windows machine. Evaluate a protected, application-bound dynamic lease with independent teardown; do not elevate the per-user installation or silently create a permanent exception. Verify stop, crash and uninstall. The current Windows path relies on native firewall consent.
3. **Desktop regression.** Repeat the passing German [compact desktop flow](../../frontend/tests/desktop-lan-flow.cjs) with the seeded UI suite. A separate dev-stack attempt reached approval and stop but did not find two visible photo cards; verify gallery, selection, return focus and the map action in English and German. Check screen-reader announcements and the persistent sharing indicator.
4. **Physical phones.** Pair current Android Chrome and iOS Safari over a real home network. Verify permission refusal, guest isolation, interruption, reconnect, code mismatch, two-device revocation, expired QR and read-only previews. Confirm older installed desktops still work with the released mobile bundle.
5. **Bootstrap isolation.** Provision a dedicated HTTPS origin before changing the pinned desktop origin. Test the transition with existing installations and rollback. Review release provenance, browser storage, logs and network requests for private data. Never publish test invitations.
6. **Recovery and privacy review.** Test setup failures independently of browser failures. Offer guided repair only when the cause can be confirmed. Verify no hidden metadata appears in derived media and that saved selections remain valid after library replacement. Recheck all user-facing documentation before release.
