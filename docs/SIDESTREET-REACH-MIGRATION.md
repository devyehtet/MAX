# Sidestreet Reach migration

Verified on 8 December 2026. The live website is https://sidestreetguides.com and Reach Dashboard is https://reach-local-ads.vercel.app.

## What is connected

- Homepage: four existing Reach placements.
- Guide articles: two placements, including the article sidebar.
- City guides: two placements.
- Topic pages: one placement.
- City Play collection at `/rich-media`: nine dedicated Reach rich-media placements and campaigns.

The website loads one Reach Publisher SDK 1.6.0 script. Active page markup no longer loads AdOpsDeck tags. Existing editorial placement IDs were retained, preserving earlier country, device, context, source, interest and retargeting campaign connections. The configuration of all 702 pre-existing workspace campaigns was checked and preserved. The nine new City Play house-ad campaigns are active.

## Control ads in Reach Dashboard

1. Open Campaigns and search for `Sidestreet | City Play`.
2. Use the Pause or Activate button for the desired campaign.
3. To replace its creative, open campaign details, choose Edit campaign, select the replacement creative and reselect the matching placement if required. Review and save.
4. To change a creative's text or assets, open Creatives, search for its name, choose Edit content / preview and save changes.
5. A visible SDK publisher page normally applies changes within five seconds plus network time. Tags do not need reinstalling.

The verified carousel campaign is `Sidestreet | City Play | Carousel`. Its active creative is `Sidestreet | City Play | Carousel B | Reach`, with the headline `Find your next favourite place.` and body `Pick a city. Make a different kind of plan.`

If several campaigns qualify for a placement, pausing one can leave another eligible ad showing. The dedicated showcase placements each have their own house-ad campaign; the carousel test confirmed that pausing its campaign emptied that slot.

## Verification completed

- Dashboard activation displayed the ad on an already-open Sidestreet page.
- Dashboard pause removed the ad, and activation restored it.
- Changing the campaign's selected creative changed the live ad.
- Editing the selected creative's headline/body updated the live ad without refreshing the publisher page.
- Live homepage showed four Reach frames and one SDK script.
- A Food article delivered a Restaurant ad with desktop and Thailand targeting.
- All nine showcase placements selected rich ads in the final live check.
- Quiz interaction worked, with no captured browser errors.
- Sidestreet build and 43 automated tests passed. Lint had no errors and two pre-existing warnings in legacy preference components.

The campaigns are Sidestreet's own house ads on its own website. Reach's CPM values are internal reporting counters; this migration does not invoke an external ad-buying or payment service.

Evidence is saved in `evidence/sidestreet-reach-migration/`, including the Dashboard workflow, live page checks, final campaign configuration and screenshots. The site checkout is `sidestreet-adopsdeck` in the parent workspace; its directory name remains unchanged although its active ad integration now uses Reach.
