# Sidestreet editorial rich media

Live on 8 December 2026. Existing publisher tags and slot IDs are unchanged.

The 695 Sidestreet editorial house-campaign variants now use 34 new rich creatives. Original images remain in the library. All campaign statuses, budgets, schedules, countries, device/gender/age segments, interests, sources and inventory exclusions were verified unchanged. The 16 excluded campaigns, including Pipeline retargeting, Pipeline/QA inventory and City Play, retain their creative assignments.

Food uses a photo carousel, hotels use pointer parallax, travel uses a flipbook, and general discovery uses a photo carousel. The immersive treatment fills the existing 300 by 250 slot, with gradient-backed typography, a lime CTA, image navigation, ad disclosure and the existing targeting label. It does not expand over editorial content. Image transitions respect reduced motion. Carousel gestures distinguish horizontal swipes from vertical scrolling and handle cancellation.

In Reach, open Creatives, find `Sidestreet | Editorial`, choose Edit content, and select **Visual style: Immersive photo**. Image assets, headline, body, CTA and colors are editable. Saving retains the creative ID and updates linked publisher frames through the existing SDK revision refresh.

These are custom Reach native creatives using photographic and interactive design references. They do not require a Nexd account or Nexd runtime.

Live checks: homepage discovery banner, food article image navigation, hotel article pointer movement, and travel article flipbook navigation. No page console errors were observed. Build and 71 automated tests passed.

Evidence is in `evidence/editorial-rich-media/`. `migration.json` includes original campaign configurations and original-to-new creative mappings for audit or restoration. The migration script reads a private session file and never creates or activates campaigns. It is resumable using that manifest. Do not delete the manifest and rerun against already migrated campaigns.

Additional photos: Vietnamese coffee by Mike Verdone, public domain; Kata Beach, public domain; Senso-ji, CC0. Source and license records remain in Sidestreet's `src/content/content.json`. Existing CC0 photo assets were reused from the Reach library.
