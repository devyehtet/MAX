# Reach network retargeting and audience pools

## What this release does

The existing Reach SDK (v1.5.0) now includes an optional network identity bridge. No separate tracker snippet is necessary. A client website may collect a consented visitor pool and selected publisher websites may use that pool to select a retarget campaign.

This is a browser-cookie matching implementation. It does not promise Google-scale identity coverage. Third-party cookie blocking and storage partitioning can prevent recognizing the same browser on different sites. The system does not bypass those controls, infer identity from IP/device, navigate visitors through tracking redirects, or use fingerprinting. A successful cookie roundtrip within one site does not prove cross-site sharing. Unmatched visitors receive other eligible ads.

## Dashboard setup

1. Register the client website under Publishers using its exact origin. It can be a tracking-only website with no ad placements.
2. Register each destination publisher and install the Reach SDK once on each site. Existing installations fetch the updated SDK automatically, subject to the script cache.
3. Open Audiences > Retargeting Audience Pools > Create audience pool.
4. Enter a pool name, choose the client website and select Last 7, 14, 30 or 90 days.
5. Choose the country and coarse device category of qualifying client visits, or All. Unknown countries/devices qualify only under All.
6. Select the publisher websites authorized to use this pool. Record the agreement/permission evidence reference.
7. Use Enable SDK network mode on selected sites. This turns on optional audience collection and network mode, increments the consent notice, and requires fresh visitor agreement. Visitors must also check the separate network option. No consent boxes are checked by default.
8. Create the pool. Earlier untracked traffic cannot be recovered; existing consented network visits within the lookback may qualify.
9. Create a normal campaign for an authorized publisher placement with a matching creative size, schedule and budget.
10. In the pool card, choose that campaign and click Link retarget campaign. Pool membership is now required. Use unrestricted creative gender/age and no other source/interest restrictions if the pool should be the only audience criterion.
11. Keep an unrestricted General fallback campaign on the placement. Pausing a pool blocks its bound campaigns; it never broadens them to everyone.

Country/device pool rules describe the source visit. Current visitor country and creative device restrictions on a campaign still apply independently. The same browser can appear in multiple country/device breakdown buckets. Membership totals are distinct source browser IDs, not identified people or guaranteed destination matches.

## Visitor flow

- A visitor may arrive from Meta, search, direct, or any other source. All eligible client website visits can qualify; a Meta click is not required or inferred.
- After the visitor agrees to local learning and separately to network retargeting, the SDK requests a publisher-bound signed network permit.
- The SDK loads a Reach-origin iframe. postMessage validates exact parent origin, frame source, message type and random request nonce. The private signing key never appears in the browser.
- The bridge makes same-origin JSON requests to Reach. A random network cookie uses HttpOnly, Secure, SameSite=None and Path=/network in production. It is not a CHIPS/partitioned cookie.
- A two-step challenge must confirm the cookie was returned before any network link or visit is retained. If it is blocked, the result is storage-blocked and no matching token is issued. Pending unconfirmed browser records expire in one minute.
- Reach stores only a hash of the random cookie ID. The browser receives a short-lived opaque matching token scoped to the current publisher, expiring within one minute.
- A publisher ad request passes that token. Reach rechecks source and destination profile lifetime, notice versions, collection settings, pool state, destination allowlist, lookback, source country/device, and all normal campaign restrictions.
- Global Privacy Control is respected in the SDK and server endpoints. GPC requests do not obtain network matching and do not use retarget pool membership.

No full page URL, referrer history, contact data or IP address is saved in the network visit table. Country uses trusted Vercel edge metadata; device is coarse user-agent classification. Local development leaves country Unknown.

## Lifetime and withdrawal

Local-only learning profiles still expire after 30 days. A visitor who separately agrees to network mode receives a profile/receipt lifetime of up to 90 days. Category events still expire after 30 days. Existing 30-day profiles are not silently extended.

A random network identity lasts at most 90 days from creation, and links never outlive their profile/consent. Daily country/device activity buckets retain the latest qualifying activity time. Lookbacks use timestamps rather than calendar labels. Expired records are excluded immediately and physically removed by request-triggered cleanup.

Withdrawing through any linked SDK deletes the linked network identity, its links, matching tokens and visit memberships across sites, plus the withdrawing site's local profile. Other sites' local-only profiles remain separate. Clearing browser storage may remove the deletion reference; retention still applies. A blocked context that never established a link cannot delete a different context's unidentified network record.

## API

Authenticated admin session and same-origin JSON writes:

- GET /api/pools
- POST /api/pools: name, sourcePublisherId, publisherIds, days, country, device, evidence
- PATCH /api/pools/:id: enabled
- PUT /api/pools/campaign: campaignId, poolId

A campaign may bind to one pool. Destination allowlists are checked before linking. Campaign copies intentionally skip pool-bound source campaigns, preventing an unrestricted copy from exposing retarget ads to everyone.

Public bridge routes: GET /network/bridge?publisher=..., POST /network/bootstrap, POST /network/confirm. Only Reach-origin bridge POST requests are accepted. Publisher origin allowlisting, signed explicit consent and a current profile are all required. Do not call these routes as a substitute for consent.

## Verification and limits

Run npm test and npm run build. The network test suite checks SQLite and libSQL, blocked cookie confirmation, forged/stale/wrong-publisher permits, unauthorized campaign binding, country/device matching, 7/14/30/90-day windows, source consent changes, expiry, withdrawal and real HTTP ad selection.

Run node scripts/network-demo.mjs for an isolated in-memory QA fixture:

- Dashboard: http://localhost:5281
- Client: http://localhost:5282
- Publisher: http://localhost:5283
- Cross-site negative test: http://127.0.0.1:5284

The positive local browser test uses different origins on the same site, not proof of unpartitioned cookies on unrelated production domains. The negative test confirms the development Lax cookie is blocked cross-site and General fallback remains selected. Production uses Secure/SameSite=None; browser privacy policies still take precedence. Testing across real client/publisher domains is required before promising delivery coverage.

Production deployment does not silently enable network tracking, invent pools or seed test identities. Existing publisher settings remain as configured. An actual client origin, authorized publisher selection, permission evidence and visitor agreement are needed to activate a real pool.

References: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie and https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning
