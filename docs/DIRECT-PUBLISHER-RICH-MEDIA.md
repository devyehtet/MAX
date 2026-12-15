# Direct publisher delivery and Rich Media Studio

Reach serves campaigns on websites registered with Reach. This workflow does not use Google Ads API, Google Ad Manager or their inventory.

## Publisher installation

1. Register the website's exact origin in **Publishers**. Register `www`, subdomains and staging origins separately.
2. Create each visible ad location in **Placements**, with its actual width and height.
3. Open **Publisher SDK**, select the website, and copy **SDK Script**. Load it once in the shared layout before `</body>`.
4. Copy the separate **Placement Tag** into the visible page BODY at the intended header, footer or sidebar location. The WordPress HTML `<head>` field is not a visible header ad location.
5. Remove legacy `adtag.js` scripts and direct ad iframes for these same slots. Install each placement once.
6. Keep **Serve ads** enabled. Allow the Reach origin in the publisher's `script-src`, `connect-src` and `frame-src` policies.

The SDK and placement IDs are public. Signing keys and administrator credentials never belong in publisher HTML.

## Campaign setup

1. Upload an image or create a rich creative in **Creatives**.
2. Choose **Create campaign**, then set the creative, brand and destination URL.
3. Select a matching placement. This is the anchor placement and establishes the creative size.
4. Under **Website delivery**, choose one placement or **Matching placements across websites**.
5. In network mode, select **Include** websites to restrict delivery. No Include selections means all registered websites with matching enabled slots. **Exclude** always overrides Include.
6. Set country, creative device restrictions, budget and schedule. Existing context, source and interest rules continue to apply.
7. Optionally choose a **Retargeting Audience Pool**. The anchor must be authorized by that pool. A destination website must pass both campaign inventory rules and pool authorization.
8. Review and activate. Other eligible campaigns can rotate in the same slot.

SDK 1.6.0 polls while the page is visible every five seconds. Campaign pause/resume, changed inventory, schedules, creative replacement and content edits change the delivery fingerprint. A loaded page normally updates within one polling interval plus network time. Unchanged polling retains the existing iframe and decision token. Legacy standalone tags do not provide this live update guarantee.

After this SDK deployment, reload a page that still has the old SDK loaded once. Browser/CDN script caches can retain the older file for up to five minutes. Thereafter, creative and campaign changes do not require reinstalling tags.

Image replacement uses **Replace image**, retaining the creative ID and dimensions. Rich creative changes use **Edit content / preview** and retain the same ID. To change dimensions, create a new creative and a matching placement. Existing campaigns remain single-placement until explicitly changed.

Campaign totals remain campaign totals. Publisher impression totals and region reports use the actual served placement, including network campaigns.

## Retargeting

Use **Audiences > Retargeting Audience Pools** to define the client website, Last 7/14/30/90 days, visit country/device and authorized destination publishers. Enable network matching on source and destination SDK controls, then choose the pool during campaign creation or bind an existing campaign in the pool manager.

General/contextual ads work without audience agreement. Cross-site retargeting requires the visitor's separate network agreement and browser support for the matching cookie. Blocking, partitioning, private browsing or cleared storage can prevent matching. No fingerprinting or IP-based identity guessing is added. Unmatched visitors can receive other eligible campaigns. Paused pools cannot serve retarget campaigns.

## Rich Media Studio

Open **Creatives > Create rich media**. Choose a format, size, text, brand colors and existing image assets. Save and use the interactive saved-version preview. Preview impressions and spend are not recorded.

The 24 supported web formats are:

| Category | Formats |
| --- | --- |
| Display | Animated banner, native card |
| Gallery | Carousel, image gallery, flipbook, CSS 3D cube |
| Interactive | Panorama viewer, pointer parallax, hotspots, tabs, countdown, scratch reveal, poll, quiz, tap mini game |
| Video | In-banner video, video with product gallery |
| Expanding | Expanding banner, multi-directional entry, push-down |
| Overlay | Lightbox, user-opened web interstitial, sticky corner anchor |
| Custom | Self-contained HTML5 ZIP |

These are Reach templates inspired by common rich-media patterns, not a claim of compatibility with every Rich Media Gallery example. Google Studio Enabler, Google dynamic feed connectors, MRAID apps, VPAID and in-stream VAST players need separate adapters and are not implemented here. Panorama is a pannable image, not a 3D model engine. Standalone HTML5 can supply a custom Canvas, WebGL or game experience within the sandbox restrictions.

Publishers must explicitly enable **Allow user-opened rich-media overlays** for expansion outside a slot. Without permission, the ad stays inline. Expansion requires a recent user gesture. The SDK owns the close control and supports Escape; iframe content cannot remove that control. In browsers supporting the Popover API, the iframe opens in the top layer without being moved or reloaded. Older browsers use fixed positioning and may be constrained by transformed/clipping ancestors.

Video requires an HTTPS MP4/WebM URL with browser-compatible encoding. It is user-controlled, not forced audio autoplay. Play, pause, quartiles and completion are deduplicated per served decision. Poll/quiz feedback is local to the ad; no identity is collected from the answer. Anonymous creative interaction counts are stored separately from billable impressions.

### HTML5 ZIP

- Maximum 2 MB ZIP, 120 entries, 8 MB expanded, 4 MB per file.
- Include `index.html`; bundle scripts, styles, images, fonts and other supported assets.
- Encrypted archives, symlinks, unsafe paths, invalid checksums and unsupported compression are rejected. macOS archive metadata is ignored.
- The outer served ad restricts publisher ancestors and origin authorization. Nested ZIP assets deliberately omit `frame-ancestors` because their parent has an opaque sandbox origin. ZIP assets are public creative content, not audience or management endpoints. Scripts run in an opaque sandbox. Forms and outside network connections are blocked. Fetches are limited to the creative's own bundled asset directory.
- Use `ReachAd.exit()` for a tracked click, `ReachAd.expand()` and `ReachAd.collapse()` for SDK layout requests. `window.clickTag` is also supplied to the entry HTML. A preview has no billable click URL.
- Arbitrary Google Studio ZIPs using Enabler are not automatically converted.

## Validation

`npm run build` and `npm test` cover both SQLite and libSQL. The feature tests include exact size matching, Include/Exclude, pool authorization, atomic campaign/pool writes, scheduling, stable delivery revisions, content replacement, publisher accounting, ZIP validation and authenticated non-billable previews for every catalog entry.

For isolated Chrome testing, run `node scripts/rich-demo.mjs`, then `PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core/index.mjs node scripts/browser-rich-qa.mjs`. The demo uses only in-memory fixtures and localhost ports 5395/5396. Browser checks exercise stable polling, live content edits, carousel/poll interaction, expansion/close/Escape, pause/resume and Dashboard creative/campaign creation. Evidence is saved in `evidence/rich-media/`.

The complete browser format matrix is in `scripts/browser-rich-matrix.mjs`. Before running it, build the included sample archive:

```sh
zip -j /tmp/reach-html5-demo.zip examples/html5-demo/index.html examples/html5-demo/style.css examples/html5-demo/creative.js examples/html5-demo/data.json
PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core/index.mjs node scripts/browser-rich-matrix.mjs
```

The matrix renders all 24 catalog entries, exercises gallery controls, hotspots, tabs, scratch, poll, quiz, playable interactions, real video playback and HTML5 bundled fetches. SDK expansion and website targeting are covered separately by the main browser QA script. The 300×250 sample ZIP in `examples/html5-demo/` is ready to customize and upload.

`node scripts/browser-html5-qa.mjs` (with the same `PLAYWRIGHT_MODULE` and sample ZIP) verifies real HTML5 serving through an SDK publisher: bundled fetches, expansion, Escape from nested frame focus, stable ad decision, and exactly one impression/click with the expected redirect. Restart the in-memory demo before this check to reset its campaign counters.

## Production verification, 7 December 2026

Reach production serves SDK 1.6.0, the five-second delivery revision and rich-media runtime assets. Existing Pipeline and Sidestreet placement endpoints return image ads with versioned media URLs. Browser verification confirms Pipeline has two SDK placement tags and renders Reach ads.

Sidestreet currently loads SDK 1.6.0 but has no Reach placement tags on its homepage. Its current site checkout maps those locations to a separate AdOpsDeck integration. This release does not replace that integration or redeploy an older Sidestreet checkout. To show Reach campaigns there, install Reach placement tags in agreed locations or explicitly migrate the existing ad locations. The configured 26 Reach placements remain available. See `evidence/rich-media/live-browser.json` and `live-check.json`.

## Gamified and shoppable studio update, 8 December 2026

The library now has 31 native/custom formats. The Gamified category contains scratch reveal, quiz, stamp collection, memory match, spin to discover and a solvable six-tile slide puzzle. Shoppable includes product carousel, a collection grid (up to four products), lookbook and side-by-side comparison (two products). Carousel and lookbook support up to six products.

In Creatives, select Create rich media, then Gamified or Shoppable. Product collection fields accept a title, price/detail, optional badge, uploaded image and individual HTTPS destination. Commerce templates open the chosen product page; checkout takes place on the merchant website. Prices are entered by the advertiser. There is no invented stock count, prize, live pricing feed or in-banner payment flow. Spins select discovery suggestions and do not award monetary prizes.

Games use a consistent cream/forest design with photographic cards, completion feedback and restart. Puzzle shuffling uses legal moves. Memory match blocks extra cards during comparison. Scratch includes pointer cancellation and a keyboard-accessible reveal button. Controls and transitions respect reduced motion. No game state or shopping selection is saved to visitor cookies or localStorage.

Product destinations are validated, then snapshotted into each delivery decision in SQLite and libSQL. Public click requests accept only a product index, never a caller-supplied redirect URL. Editing a creative does not change the product destination of an already counted impression. Invalid product indices do not record clicks; paused/expired campaigns cannot redirect. Product image version changes participate in SDK delivery revisions.

Sidestreet has seven additional house campaigns/placements in its reference page, now showing 16 examples. Existing homepage `home-middle` and `home-bottom` placements serve Memory Match and Product Carousel respectively, across their 98 original campaign variants. Targeting, budgets, statuses and exclusions were retained. Other homepage/article placements and Pipeline retargeting were not reassigned. Demonstration product cards link to real Sidestreet guide pages and show destinations instead of fabricated selling prices.

Validation: Reach build and 74 tests; Sidestreet build and 43 tests. Chrome checks covered all six games, memory restart, a 14-move puzzle solution, selected product navigation to food and hotel guides, collection text fitting, live homepage game/commerce slots, and Dashboard product editing with a saved version-2 preview. Evidence and restoration mappings: `evidence/games-commerce/`.

## Photo-first Article placements, 8 December 2026

Both existing 300 by 250 guide placements now use native gamified and shoppable creatives. The after-cover slot uses memory match for food, scratch reveal for hotels and photo puzzles for travel; general-audience variants use memory match. The after-article slot uses a contextual product deck. Travel context intentionally allows hotel and travel campaigns, as before, so an eligible hotel scratch ad can also appear on a travel article. Existing interest/source/country/device and consent rules remain in effect.

The new **Visual interactive** style uses full-bleed photography, compact copy, image thumbnails, angled card previews, actual horizontal dragging, arrow controls and a product hotspot. Vertical gestures and pointer cancellation leave the selected product unchanged. Product details and tracked exits are available without requiring a swipe. Status text stays available to assistive technology; ad disclosure and audience labels remain visible. Motion respects reduced-motion preferences.

Two original illustrative campaign photographs replace the older cafe and coastal images within the owned visual creatives. Originals, delivery JPGs and generation prompts are recorded in `evidence/article-interactive/CREATIVE-ASSETS.md`. These are concept images, not property photographs or product availability claims. Checkout remains on configured external merchant pages; the house examples link to Sidestreet guides.

The migration cloned 68 Article creative counterparts and reassigned 266 existing campaign variants, without creating more campaigns. Original status, budget, schedule, country, demographic/device cohort, source, interest, destination, inventory exclusions and pool restrictions were verified. The original creatives remain in the library. No publisher-side tag changes were required.

Dashboard browser QA replaced the Thailand desktop food campaign's primary memory creative with a same-cohort scratch creative, observed the change on the already-open food article, then restored the primary creative. A separate Dashboard content edit changed the primary headline to `Taste & play.`; the open article displayed it without reloading. A minute-input schedule-rounding bug discovered during this test was fixed; untouched seconds/milliseconds are now preserved on campaign edits. The tested campaign's original schedule was restored and all Article campaign rules rechecked.

Live browser checks covered a matching pair, pointer-based scratch completion on a hotel article, actual swipe selection and hotspot opening in the after-article product deck, and a tracked product exit to the Phuket city page. Travel delivery was observed as both an initial puzzle and an eligible hotel scratch, consistent with existing travel category rules. Final checks: Reach build, 79 automated tests, and no console errors on the inspected article pages. Evidence and restoration mappings are in `evidence/article-interactive/`.
