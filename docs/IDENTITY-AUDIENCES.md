# Reach Identity & Audience system

Audience manager: Dashboard > Audiences > choose a publisher > Identity & Audiences.

## Status definitions

- Reach-only: active publisher profiles with no eligible external destination.
- Meta / Google export-ready: supported email/phone hashes, recorded sharing rights, the correct advertiser and an enabled destination pass local checks. These two counts can overlap.
- API sync not connected: there is no external OAuth/token connector. Nobody is sent to Meta or Google by this implementation. An account ID is a configuration record, not verified access.
- Download identity package: an authenticated JSON preparation package, not a platform-specific upload file. Never claim it has matched or been accepted by a platform.

Eligibility declarations and evidence references are operator-supplied. Reach does not independently validate ownership, consent or platform eligibility. The conservative Google Customer Match route implemented here requires advertiser first-party email/phone data. Other Google product integrations are not implied.

## Setup

1. Register the publisher and install its SDK.
2. In Publisher SDK, enable optional audience collection. For impression audiences, also enable "Include Reach ad-view audiences after fresh agreement". This increments the notice revision and requires visitors to agree again. Both settings default off.
3. Profiles remain publisher-scoped, expire in 30 days and are not created by URL-source matching. Sidestreet's existing URL-only collection settings are preserved during deployment.
4. Associate identity only from a real publisher/advertiser interaction with evidence. Do not guess identity from interests, IP address or user agent.
5. Record separate Meta/Google sharing permissions. Learning agreement does not automatically authorize external sharing.
6. Configure each destination's ad account, exact advertiser name and eligibility evidence.
7. Review Reach-only blockers, then inspect Meta/Google tabs. Download a preparation package only for eligible profiles.

## Publisher backend identity integration

Use an authenticated publisher-owned form endpoint. Bind a contact supplied through a legitimate interaction to the same browser using the SDK's current receipt:

```js
// On the publisher page, after a real contact interaction and appropriate permission.
const receipt = window.ReachPublisher.getConsentReceipt();
if (!receipt) throw new Error('No current Reach audience agreement');
// Send receipt to your own authenticated backend with the contact interaction.
// Do not put Reach signing keys in browser JavaScript.
```

On that publisher backend, normalize email (trim and lowercase), or phone (country code and digits as required by the eventual destination), and SHA-256 hash it. Do not upload raw contact data to Reach. Obtain the publisher signing key from the existing protected /api/publishers/:id/audience-key route. Keep it in server-side secrets.

```js
import {createHash, createHmac, randomBytes} from 'node:crypto';
// This handler must verify the contact interaction, rights, and same-browser association.
const input = {
  action: 'identity',
  receipt: verifiedInteraction.reachConsentReceipt,
  type: 'email_sha256',
  value: createHash('sha256').update(verifiedInteraction.email.trim().toLowerCase()).digest('hex'),
  advertiser: 'Exact advertiser name',
  evidence: verifiedInteraction.permissionRecordReference,
  associationConfirmed: true,
  metaPermission: verifiedInteraction.metaSharingPermission === true,
  googlePermission: verifiedInteraction.googleSharingPermission === true,
  advertiserFirstParty: verifiedInteraction.advertiserCollectedDirectly === true,
  days: 30
};
const time = String(Date.now());
const nonce = randomBytes(16).toString('hex');
const body = JSON.stringify(input);
const signature = createHmac('sha256', process.env.REACH_PUBLISHER_SIGNING_KEY)
  .update(time + '.' + nonce + '.' + body).digest('base64url');
const response = await fetch('https://reach-local-ads.vercel.app/audience/profile', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-reach-publisher': process.env.REACH_PUBLISHER_ID,
    'x-reach-time': time,
    'x-reach-nonce': nonce,
    'x-reach-signature': signature
  },
  body
});
if (!response.ok) throw new Error('Reach rejected the identity association');
```

The signature covers the exact JSON bytes. Requests expire after 60 seconds and nonces prevent replay. Reach verifies the SDK receipt and publisher scope, then computes the profile hash server-side. Custom publisher integrations can instead supply their existing 32-character hex profileId, already used with the signed audience API. The public SDK CORS endpoint does not accept identity upload actions.

To revoke just the links, send a new signed request with `action: 'unlink-identity'` and the same receipt/profileId. Dashboard removal is also available. SDK withdrawal deletes profile, events, sources, identity links and exposure associations. A retained browser receipt cannot recreate a withdrawn profile through identity ingestion.

## Data and retention

- No probabilistic graph, fingerprinting, demographic inference or cross-publisher merge is added.
- SHA-256 contact hashes are still personal data. They appear only in authenticated export responses, never summary rows or public SDK responses.
- Identity link lifetime is capped at both 30 days and the existing profile expiration.
- Ad-view audiences use signed profile tokens. An issued decision alone does not count; its server-side recorded impression is required. This is the existing measured-impression mechanism, not proof of human attention.
- Export audit records store counts, destination and `prepared-not-sent`, not contact hashes.
- Paused publishers, paused collection, stale notices, expired profiles and withdrawn profiles are excluded from eligibility. Expired links/exposures are cleaned on identity requests; expired profiles use the existing audience cleanup.
- Downloaded files cannot be recalled automatically. If a user withdraws after a manual import, downstream removal must be handled in the destination.

## API

Admin session + same-origin JSON required for writes:

- GET /api/identity/summary?publisherId=...&kind=all|exposed&campaignId=...
- POST /api/identity/link
- DELETE /api/identity/link
- PUT /api/identity/destination
- POST /api/identity/export

The impression filter supports campaignId in the API. Current UI offers all active profiles or all Reach ad viewers within 30 days. Production has no seeded identities or fake audiences.

## Validation

Run `npm test` and `npm run build`. `node scripts/identity-demo.mjs` opens a separate in-memory QA workspace at localhost:5274 with synthetic example.invalid identifiers. It never writes production data.
