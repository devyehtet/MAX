# Pipeline to Sidestreet live retargeting

Configured on 2026-12-03 at https://reach-local-ads.vercel.app/.

- Client: https://pipeline.business/
- Publisher: https://sidestreetguides.com/
- Both already contain the Reach SDK. No duplicate WordPress tags were added. Sidestreet loads the SDK through its existing Next.js component.
- Network mode and optional collection are enabled with site-specific disclosure text. Visitors must separately agree to network retargeting on each site. Existing unrelated source/category settings were preserved.
- Four pools: Pipeline visitors | Last 7 days, Last 14 days, Last 30 days, Last 90 days. Country/device rules are All; additional segmented pools can be created in Dashboard > Audiences.
- Active campaign: Pipeline retarget | Sidestreet homepage | Last 7 days.
- Placement: pl_7a287e6c9359468c97256f9147dde3de (300x250).
- Creative: Pipeline | Return to your pipeline | Retarget 300x250.
- Destination: https://pipeline.business/.
- Internal recorded budget: MMK 100,000; CPM: MMK 1,000. This Reach server records spend, it does not buy Google/Meta media or collect a payment.
- Existing fallback campaigns remain available. Only the 7-day pool is bound to the new campaign; the other windows are ready for later campaign selection.

## Verification

66 automated tests and build passed. scripts/verify-pipeline-live.mjs passed live HTTPS assertions for fallback without a match, opted-in Pipeline visit linked to Sidestreet, target creative selection, impression, click redirect, wrong-publisher token, forged token, blocked-cookie fallback, and source withdrawal. The script withdrew its temporary test profiles.

This was HTTP protocol emulation of cookie transport. Real browser third-party cookie behavior and rendered page appearance were not tested in this run because computer/browser control was unavailable. Do not describe these results as a completed real-browser end-to-end test. Browser cookie blocking or partitioning may prevent cross-site matches even when all server checks succeed.

## Manual browser check still required

1. Open pipeline.business and the Audience learning control.
2. For your test visit, agree to adult learning and separately to optional Reach network retargeting.
3. Visit sidestreetguides.com in the same browser, make the same separate choices, then inspect the first homepage ad.
4. Where cross-site cookie sharing is allowed, expect the Pipeline creative. A storage-blocked status must retain fallback advertising. A cookie confirmation alone does not prove cross-site sharing in a partitioned browser.
5. Withdraw through the SDK after testing and check that subsequent fresh publisher ad requests no longer select this retarget campaign.

## Maintenance

scripts/pipeline-network-setup.mjs is a guarded one-time deployment maintenance script. It runs only with explicit build-time REACH_PIPELINE_SETUP=apply (or inspect for read-only output), never on ordinary builds or page requests. It reuses its named pools, creative and campaign and does not create test visitors. Production secret values are never logged. The local temporary credential file was removed.

See evidence/pipeline-sidestreet-retarget/setup.json, live-protocol.json and status.json for IDs and results without consent tokens or network cookies.
