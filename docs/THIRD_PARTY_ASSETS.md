# Third-Party Assets (CC0)

This file tracks all third-party assets vendored under `/Users/francescoamato/dev/tennis-vibe-web/public/assets/cc0`.

## Policy
- License target: CC0 only.
- Source-of-truth registry: `/Users/francescoamato/dev/tennis-vibe-web/src/game/assets/cc0AssetRegistry.ts`.
- Validation gate: `/Users/francescoamato/dev/tennis-vibe-web/scripts/check-cc0-assets.mjs`.
- Size budget: ~25 MB total.
- Safety gate: only whitelisted media extensions are allowed (`audio: .ogg/.wav/.mp3`, `visual: .png/.jpg/.jpeg/.webp`); executables/scripts are rejected.
- Trusted source policy: only well-known public repositories (currently Kenney and Freesound), all via HTTPS.

## Current Status
- Phase C audio pack integrated with real recorded assets.
- Core playback supports `LEGACY` and `CC0` modes with fallback to legacy per cue.
- Background music is intentionally disabled for now (`audioTuning.musicEnabled = false`) while SFX/crowd remain active.
- Phase D visual polish pack is integrated behind `Asset pack: CC0` with legacy fallback.
- CC0 detour delivery is complete; roadmap execution now resumes from M6.

## Operator Notes
- Maintenance runbook: `/Users/francescoamato/dev/tennis-vibe-web/docs/ASSET_PACK_OPERATIONS.md`.
- Required pre-commit gates for any CC0 change:
  - `bun run check:cc0-assets`
  - `bun run build`

## Source Packs
- Kenney Impact Sounds (CC0): [kenney.nl/assets/impact-sounds](https://kenney.nl/assets/impact-sounds)
- Kenney Interface Sounds (CC0): [kenney.nl/assets/interface-sounds](https://kenney.nl/assets/interface-sounds)
- Kenney Music Jingles (CC0): [kenney.nl/assets/music-jingles](https://kenney.nl/assets/music-jingles)
- Kenney Particle Pack (CC0): [kenney.nl/assets/particle-pack](https://kenney.nl/assets/particle-pack)
- Kenney Retro Textures (CC0): [kenney.nl/assets/retro-textures-1](https://kenney.nl/assets/retro-textures-1)
- Kenney UI Pack (CC0): [kenney.nl/assets/ui-pack](https://kenney.nl/assets/ui-pack)
- Kenney Game Icons (CC0): [kenney.nl/assets/game-icons](https://kenney.nl/assets/game-icons)
- Freesound (CC0 clips):
  - Tennis match ambience (`114052`): [freesound.org/people/huubjeroen/sounds/114052](https://freesound.org/people/huubjeroen/sounds/114052/)
  - Small crowd gasp (`264376`): [freesound.org/people/HowardV/sounds/264376](https://freesound.org/people/HowardV/sounds/264376/)
  - Audience clapping (`429149`): [freesound.org/people/Zeraora/sounds/429149](https://freesound.org/people/Zeraora/sounds/429149/)
  - Crowd cheer (`346689`): [freesound.org/people/deleted_user_2104797/sounds/346689](https://freesound.org/people/deleted_user_2104797/sounds/346689/)

## Attribution Ledger
| Asset Key | Local Path | Source | License | Credit |
| --- | --- | --- | --- | --- |
| `cc0_sfx_serve_01` | `/public/assets/cc0/audio/sfx/serve_01.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_serve_02` | `/public/assets/cc0/audio/sfx/serve_02.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_racket_01` | `/public/assets/cc0/audio/sfx/racket_01.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_racket_02` | `/public/assets/cc0/audio/sfx/racket_02.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_bounce_01` | `/public/assets/cc0/audio/sfx/bounce_01.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_bounce_02` | `/public/assets/cc0/audio/sfx/bounce_02.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_net_01` | `/public/assets/cc0/audio/sfx/net_01.ogg` | Kenney Impact Sounds | CC0 | Kenney |
| `cc0_sfx_out_01` | `/public/assets/cc0/audio/sfx/out_01.ogg` | Kenney Interface Sounds | CC0 | Kenney |
| `cc0_sfx_point_01` | `/public/assets/cc0/audio/sfx/point_01.ogg` | Kenney Interface Sounds | CC0 | Kenney |
| `cc0_sfx_ui_move_01` | `/public/assets/cc0/audio/sfx/ui_move_01.ogg` | Kenney Interface Sounds | CC0 | Kenney |
| `cc0_sfx_ui_confirm_01` | `/public/assets/cc0/audio/sfx/ui_confirm_01.ogg` | Kenney Interface Sounds | CC0 | Kenney |
| `cc0_sfx_pause_open_01` | `/public/assets/cc0/audio/sfx/pause_open_01.ogg` | Kenney Interface Sounds | CC0 | Kenney |
| `cc0_sfx_pause_close_01` | `/public/assets/cc0/audio/sfx/pause_close_01.ogg` | Kenney Interface Sounds | CC0 | Kenney |
| `cc0_crowd_bed_loop_01` | `/public/assets/cc0/audio/crowd/bed_loop_01.ogg` | Freesound `114052` | CC0 | huubjeroen |
| `cc0_crowd_ooh_01` | `/public/assets/cc0/audio/crowd/ooh_01.ogg` | Freesound `264376` | CC0 | HowardV |
| `cc0_crowd_applause_01` | `/public/assets/cc0/audio/crowd/applause_01.ogg` | Freesound `429149` | CC0 | Zeraora |
| `cc0_crowd_cheer_01` | `/public/assets/cc0/audio/crowd/cheer_01.ogg` | Freesound `346689` | CC0 | deleted_user_2104797 |
| `cc0_music_loop_a_01` | `/public/assets/cc0/audio/music/loop_a_01.ogg` | Kenney Music Jingles | CC0 | Kenney |
| `cc0_music_loop_b_01` | `/public/assets/cc0/audio/music/loop_b_01.ogg` | Kenney Music Jingles | CC0 | Kenney |
| `cc0_music_stem_pulse_01` | `/public/assets/cc0/audio/music/stem_pulse_01.ogg` | Kenney Music Jingles | CC0 | Kenney |
| `cc0_music_stem_chime_01` | `/public/assets/cc0/audio/music/stem_chime_01.ogg` | Kenney Music Jingles | CC0 | Kenney |
| `cc0_vfx_impact_01` | `/public/assets/cc0/visual/vfx/impact_spark_01.png` | Kenney Particle Pack | CC0 | Kenney |
| `cc0_vfx_bounce_01` | `/public/assets/cc0/visual/vfx/bounce_dirt_01.png` | Kenney Particle Pack | CC0 | Kenney |
| `cc0_vfx_net_01` | `/public/assets/cc0/visual/vfx/net_burst_01.png` | Kenney Particle Pack | CC0 | Kenney |
| `cc0_vfx_trail_01` | `/public/assets/cc0/visual/vfx/trail_trace_01.png` | Kenney Particle Pack | CC0 | Kenney |
| `cc0_arena_tiles_01` | `/public/assets/cc0/visual/arena/court_overlay_tiles_01.png` | Kenney Retro Textures | CC0 | Kenney |
| `cc0_arena_decal_01` | `/public/assets/cc0/visual/arena/court_decal_pattern_01.png` | Kenney Retro Textures | CC0 | Kenney |
| `cc0_arena_crowd_banner_01` | `/public/assets/cc0/visual/arena/crowd_banner_strip_01.png` | Kenney Retro Textures | CC0 | Kenney |
| `cc0_ui_panel_01` | `/public/assets/cc0/visual/ui/panel_gloss_blue_01.png` | Kenney UI Pack | CC0 | Kenney |
| `cc0_ui_icon_play_01` | `/public/assets/cc0/visual/ui/icon_play_outline_01.png` | Kenney UI Pack | CC0 | Kenney |
| `cc0_ui_icon_target_01` | `/public/assets/cc0/visual/ui/icon_target_white_01.png` | Kenney Game Icons | CC0 | Kenney |
