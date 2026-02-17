# Asset Pack Operations

This runbook documents how to maintain the `LEGACY` and `CC0` asset packs safely.

## Runtime Rollback (No Code Changes)
- Open menu or pause settings.
- Set `Asset pack` to `LEGACY` to disable all CC0 visuals/audio at runtime.
- Set `Asset pack` to `CC0` to re-enable CC0 assets.
- The setting persists via local storage.

## Validation Gates
Run both commands before committing any asset-pack change:

```bash
bun run check:cc0-assets
bun run build
```

## Add or Replace a CC0 Asset
1. Source only trusted CC0 media (Kenney, Freesound, other approved repositories) via HTTPS.
2. Place files under:
   - `public/assets/cc0/audio/...`
   - `public/assets/cc0/visual/...`
3. Register each file in:
   - `src/game/assets/cc0AssetRegistry.ts`
4. Wire cues:
   - audio: `src/game/assets/audioSampleConfig.ts`
   - visuals: `src/game/assets/visualSampleConfig.ts`
5. Update attribution in:
   - `docs/THIRD_PARTY_ASSETS.md`
6. Run validation gates.

## Safety Constraints
- Keep only media files. No scripts/executables.
- Allowed extensions:
  - audio: `.ogg`, `.wav`, `.mp3`
  - visual: `.png`, `.jpg`, `.jpeg`, `.webp`
- Repository budget for CC0 assets is approximately 25 MB total.
- Enforced by `scripts/check-cc0-assets.mjs`.

## Fail-Soft Behavior
- `BootScene` preloads registry assets.
- If a CC0 file fails to load, runtime keeps playing via per-cue legacy fallback.
- This guarantees playability even with partial/missing CC0 assets.
