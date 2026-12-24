# MerQato Editorial Studio · Carousel export plan

**Status: proposal only.** Keep existing issues and templates unchanged. No automatic publishing or scheduling.

## Recommendation

Keep one editable four-page story. Use 4:5 as the default proof for Instagram Feed and Facebook organic. Give TikTok a separate 9:16 composition, not a stretched copy. Lock one pixel size across every slide in a set. Switching proofs must not rewrite the master story, crops, approval or page order.

## What the current implementation does

- TypeScript and React (TSX), Next.js App Router, CSS/Tailwind, PostgreSQL via Drizzle. `PublicationPage` and `buildCtx` are already shared by preview and download. Keep them shared.
- `src/lib/brand.ts` has Instagram and Facebook at 1080 × 1350 and TikTok at 1080 × 1920. A render pass already uses one size for the whole set.
- The separate choices in `src/components/export/export-panel.tsx` can disagree: previewing TikTok does not change the ZIP, PDF or 2× PNG package, which all use Instagram. `src/lib/export-client.tsx` also describes 2× images using the base dimensions in the ZIP, truncates the TikTok caption, and initiates multiple downloads for the PNG sets. Export history records base dimensions too.
- Frame check: the four reference slides use x = 84–996 and y = 64–1286 at 4:5. The nominal text frame clears a centered 3:4 crop; actual headlines and imagery still need checking. At 9:16, the frame reaches x = 996 and y = 64–1616. Against the proposed TikTok guides, the frame extends 186 px into the top, 96 px into the right and 196 px into the bottom. This measures the frame, not every glyph or a live platform screen.

## Editor and download flow

1. **Choose a destination and placement.** The studio suggests a size. Save the selected preset for that proof, not as an edit to the source layout. Support switching back to the original at any time.
2. **Proof all four slides.** Show fit-to-screen, 100% and phone-width views. Keep a live thumbnail of the first slide in export order, even when editing another slide. Reordering updates the thumbnail. Toggle crop and interface guides independently; neither is part of the exported artwork.
3. **Check and approve.** Wait for fonts and images, then check the real layout. Report the slide and field for any clipped, overlapping, missing or out-of-bounds content. Block download for broken layouts, missing required assets, unresolved placeholders, unsafe critical text or mixed dimensions. Warn about estimated thumbnail crops, dense copy and collage behavior. Offer a targeted edit, never silent removal or smaller-than-readable type. Approval follows the exact story revision, slide order and proof. Recheck after edits.
4. **Download the approved set.** Primary: one platform ZIP. Secondary: save an individual slide or copy its caption, useful on mobile. Provide a separate “All approved destinations” archive with one folder per placement. Never mix ratios in one upload folder. Keep print PDF and 2× archives explicitly separate from social files and label their real sizes.
5. **Share manually.** Extract the chosen folder, select the numbered images in sequence in the destination app, review the native preview, paste the supplied copy, then post. The ZIP and PDF are not carousel slides.

## Canvas presets and placement behavior

| Proof | Exact output per slide | Preview and packaging |
| --- | --- | --- |
| Cross-post portrait · 4:5 | 1080 × 1350 | Default Instagram and Facebook organic. Instagram cover: show a centered 1012 × 1350 guide, allowing 34 px per side after conservative rounding. Facebook: show a possible multi-photo collage, not a guaranteed swipeable deck. |
| Instagram tall · 3:4 | 1080 × 1440 | Native app option. The modeled 3:4 tile shows the whole image. Keep automated publishing constraints separate from manual uploads. |
| Universal square · 1:1 | 1080 × 1080 | Facebook organic or recommended Meta ad default. For ads, include each card's headline, description and destination URL in a companion file, not as fake buttons. Feed placements may also support 4:5. |
| TikTok Photo Mode · 9:16 | 1080 × 1920 | Separate native proof. Show the UI mask and centered 3:4 and square thumbnails. Larger text, fewer words, one main idea per slide. |
| Instagram landscape · about 1.91:1 | 1080 × 566 | Wide photography and screenshots. Only about 425 px of width survives a centered 3:4 grid crop. Warn before approval. A 1920 × 1080 widescreen export is 16:9 and must not be substituted. |

Use four slides for the current editorial format. If variable-length panoramas are enabled, check the count by placement: 2–20 for native Instagram, 2–10 for Meta carousel ads, 2–35 for TikTok photo sets. Do not apply the ad limit to Facebook organic posts by default.

### TikTok placement

Shade 250 px at the top, 180 px at the right and 500 px at the bottom. That leaves **900 × 1170** before a left inset. Add a 20 px left buffer to get **880 × 1170** (x = 20–900, y = 250–1420). Retain editorial breathing room inside this rectangle. For a cover that should also survive a centered square tile, keep the essential headline and focal subject in the intersection: x = 20–900, y = 420–1420.

These are conservative studio guides, not guaranteed platform measurements. Device, caption length, controls and tab can change the visible area. Hiding a guide must not turn off the checks. Artwork and paper may extend behind the interface; essential text, logo, diagram labels, contact details and page numbers must not.

### Art direction and copy

Give each template a fixed composition per supported size. Reflow blocks, preserve image proportions and retain the focal point. Store optional line breaks, crops and shorter copy per proof. Do not automatically change wording, typeface, accent or the source issue. Use a dedicated side-by-side treatment for landscape instead of shrinking two newspaper columns. A dense page that cannot fit must be flagged for editorial revision.

For **Your Own Operating System**, specifically check the cover's supporting line, the problem page's quote attribution, the diagram's “Concept only” caption and the closing email. Do not treat a successful PNG download as evidence that every line survived.

## Delivery order and release checks

1. **Reliable downloads first.** Drive preview, approval, render, filenames, ZIP contents, PDF orientation and history from one selected proof. Provide 01-cover.png through 04-outlook.png in actual export order, plus editable platform caption, hashtags and a Facebook link where appropriate. Use exported pixel dimensions, not nominal 1× sizes. Never cut captions silently.
2. **Protect the existing formats.** Add non-printing guides, first-slide thumbnail previews and overflow checks. Recompose the TikTok layout inside the safe area. Review editorial cuts separately from layout changes.
3. **Expand only after proofing.** Add tall, square and landscape variants. Test all seven templates, long headlines, real uploads, changed focal points and reordered pages. Compare exported pixels at 100% and phone width; verify guide toggles produce identical clean files. Confirm the four-page reference at all five sizes (20 slides) and test native app previews on phones before release.
4. **Panorama as an optional mode.** Design one continuous 1080 × N by 1350 px strip (4320 × 1350 for four slides). Mark seams every 1080 px, warn on split words and faces, then export exact adjacent 1080 × 1350 slices. Check that joining PNGs in order reproduces the strip pixel-for-pixel. No seam guides in files. Use a tiled renderer for long strips to avoid browser canvas limits.

## References to recheck at implementation

- [Instagram photo resolutions](https://help.instagram.com/1631821640426723/) and [multi-photo posts](https://help.instagram.com/269314186824048/)
- [Meta Instagram API media constraints](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media.md) — separate from the native app
- [Meta Facebook Feed carousel ad guide](https://www.facebook.com/business/ads-guide/update/carousel) and [Marketplace placement](https://www.facebook.com/business/ads-guide/update/carousel/facebook-marketplace/traffic)
- [TikTok photo posting](https://support.tiktok.com/en/using-tiktok/creating-videos/making-a-post) and [TikTok's discussion of variable UI safe zones for ads](https://ads.tiktok.com/help/article/tiktok-auction-in-feed-ads) — not an exact organic Photo Mode mask specification
