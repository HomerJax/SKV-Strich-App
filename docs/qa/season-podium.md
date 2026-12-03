# Season podium integration — 2026-12-02

## Scope

- `/power-user/season-recap?view=podium` opens Gold; `&place=2` and `&place=3` select Silver/Bronze.
- Simulation uses the signed-in player's profile and statistics. The `Echt` control restores the actual rank; the checkbox simulates ties without changing data.
- Existing `addRanks` determines competition ranks (wins, then appearances; equal scores share rank and skip subsequent places). The recap passes the resulting rank and tie flag to the podium card.
- Ordinary training/team winner cards and database permissions are unchanged. Existing Power User authentication still protects the preview.
- All three original MP4 files are stored byte-for-byte under `public/awards/season-podium-{1,2,3}.mp4`. Provenance and SHA-256 digests are recorded in `season-podium-sources.json`.
- PNG posters were decoded directly at 0.125 seconds, with a readable front-facing plaque. The approved originals already contain descending trophy sizes and rank-specific celebration effects.
- Static export uses the poster. Animated export draws the appropriate original MP4 at its normal speed into the full card, waits for its actual end and briefly holds the initial/final frame to avoid encoder trimming. The shared card is necessarily encoded as a new video, while the source animation remains untouched. Output is 720 × 1280 MP4 where supported, otherwise WebM.
- The supplied ZIP was inspected and its MP4 hashes matched. Its patch was not applied: it used another player's profile in the Gold simulation and handled ties only for Gold.

## Validation

- TypeScript and Next.js production build.
- Scoped ESLint for all podium components, loader and route.
- `node --experimental-strip-types --test scripts/season-podium.test.mjs`: approved video byte identity, all three medals, missing/outside-podium ranks, and ties including 1/1/3 and 1/2/2/4.
- Read-only comparison against the existing standings endpoint's computation using the actual season: personal rank, wins, appearances and player count agree.
- Browser tests at 393 × 852 using the actual recap data: all three selections, PNG downloads, MP4 downloads, shared places, restoring the real rank, reduced-motion poster, no horizontal overflow or runtime errors. No production data was modified.
- Visual inspection of posters, exported cards and decoded MP4 frames; ffprobe validation of H.264 and 720 × 1280 output.

## Existing limitation

The full repository ESLint run has unrelated pre-existing errors. A clean checkout of the original commit reports 38 errors and 136 warnings. This change fixes the recap's unescaped apostrophe; it does not attempt an unrelated whole-app lint cleanup.

A native iPhone/Safari device test is still useful for OS-specific sharing. The available signed-in production browser account redirects away from the Power User route, so the authenticated Power User UI is tested locally using real read-only recap data, and production deployment/assets are checked separately.
