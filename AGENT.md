# Agent Rules

You MUST read and follow docs/GAME_BLUEPRINT.md for global requirements.

Golden rules:

1) Work in small checkpoints. After each checkpoint: game starts, playable, no critical errors.
2) Keep tunables centralized in `src/game/config/` and expose key values for quick tuning.
3) Add debug overlays early and keep them updated (ball + player + AI).
4) Keep visuals cohesive: illustration style, consistent palette, consistent line weights. Prefer self-made SVG or CC0 packs.
5) If unsure, make a reasonable assumption and document it in README or docs.
6) End every change with:
   - list of files modified
   - how to validate in the browser
   - suggested git commit message
