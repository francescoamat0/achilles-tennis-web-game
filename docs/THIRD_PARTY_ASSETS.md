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
- Visual CC0 assets are pending Phase D.

## Source Packs
- Kenney Impact Sounds (CC0): [kenney.nl/assets/impact-sounds](https://kenney.nl/assets/impact-sounds)
- Kenney Interface Sounds (CC0): [kenney.nl/assets/interface-sounds](https://kenney.nl/assets/interface-sounds)
- Kenney Music Jingles (CC0): [kenney.nl/assets/music-jingles](https://kenney.nl/assets/music-jingles)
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
