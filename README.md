# Broken Achilles' Tennis

This web-based game stems out of (unfortunate) personal experience. I ruptured my Achilles tendon while playing tennis and had a completely rational thought:
"what if I could still play tennis with crutches and a giant brace?"

This game is that unrealistic dream, rendered in-browser with questionable confidence and decent topspin.

## What this is

Single-player tennis game built with Phaser + TypeScript.

Right now the main playable mode is quick match against AI, with adjustable difficulty and gameplay toggles from the in-game menu.

## Local setup

### Prerequisites

- Bun `1.3+`

### Run locally

```bash
git clone <your-repo-url>
cd tennis-vibe-web
bun install
bun run dev
```

Then open the localhost URL.

### Useful commands

- `bun run dev`: start local dev server
- `bun run build`: typecheck and production build
- `bun run test:typecheck`: TypeScript checks for `src/` and `tests/`
- `bun run test:unit`: run unit tests
- `bun run test:integration`: run integration tests
- `bun run check:cc0-assets`: validate CC0 asset registry, file safety, and budget
- `bun run test:gate`: local quality gate (`typecheck + asset checks + unit + integration`)

## How to play (basics)

### Start a match

- Launch the game and use the menu (`UP/DOWN`, `LEFT/RIGHT`, `ENTER`) to pick options.
- You can tune difficulty, coach hints, trajectory aid, precision mode, asset pack, and debug overlay before starting.

### Core controls

- Move: `W` `A` `S` `D`
- Aim: mouse
- Hit: hold/release left click or tap `SPACE`
- Shot family: `1` flat, `2` topspin, `3` slice
- Spin bias: `Q` (more backspin), `E` (more topspin)
- Pace modifier: `SHIFT`
- Safety modifier: `CTRL`
- Pause: `ESC`
- In-match help overlay: `H`

### Controller support

In the current state, gamepad input is integrated for in-match gameplay, but menus are still keyboard-driven for now.

- Works with controller: movement, aim, hit/charge, shot type, spin adjust, pace/safety modifiers, pause toggle.
- Still keyboard-only: main menu navigation and pause-menu command navigation.

Current gamepad mapping (Xbox-style labels usually match, but browser mappings can vary):

- Move: `Left stick`
- Aim: `Right stick`
- Charge shot: `RT` (hold/release)
- Tap hit: `A`
- Shot type: `X` (flat), `Y` (topspin), `B` (slice)
- Spin adjust: `LB` / `RB`
- Pace modifier: `LT`
- Safety modifier: `L3` (left stick press)
- Pause: `Menu/Start`

## Game dynamics

### Rally loop

1. `InputMappingSystem` reads keyboard/mouse (and gamepad), including charge release and shot modifiers.
2. `ContactSystem` evaluates timing (`early` / `perfect` / `late`) and computes strike quality from timing, movement penalties, and pressure context.
3. `Ball` state updates with speed, vertical arc, topspin/sidespin, drag, and bounce behavior.
4. `RulesEngine` + `BounceRules` decide serve legality, net faults, in/out calls, first-bounce side faults, and double-bounce point ends.
5. `ScoringSystem` applies tennis scoring (deuce/ad, games, set win at 6 with 2-game margin).
6. AI pipelines (`AITacticsSystem` + `OpponentAISystem`) pick prepare positions, shot targets/types, and difficulty-based execution quality.

### Shot model in plain language

- `1` flat: faster and lower risk baseline hitter.
- `2` topspin: safer net clearance and stronger post-bounce jump.
- `3` slice: lower, skiddier behavior and situational control shots.
- `Q` / `E`: adjust spin bias.
- `SHIFT`: adds pace (more upside, more chaos).
- `CTRL`: adds safety (more margin, less pace).
- Charge timing matters: great timing and cleaner contact produce better depth/pace outcomes.

### Pressure and difficulty behavior

- Incoming shot quality and pace feed a pressure model that affects jitter, power penalties, and forced defensive replies.
- AI difficulty is not just "more speed":
  - `easy`: slower, more errors, less clean strike windows
  - `medium`: balanced default
  - `hard`: faster coverage, better pressure handling, stronger shot quality
- AI also shifts tactical profile (grinder / first-strike / retriever) based on point context.

### Match flavor and assists

- "Broken Achilles'" mode is intentionally flavor, not a medical simulator.
- Coach hints can call out repeated mistakes (net errors, timing trends, no-topspin rallies).
- Trajectory aid and precision mode are optional toggles to tune readability vs execution challenge.

## Repo structure

```text
tennis-vibe-web/
├─ src/
│  ├─ game/
│  │  ├─ scenes/        # Boot/menu/court scenes
│  │  ├─ systems/       # Rules, scoring, AI, input, audio, coaching
│  │  ├─ entities/      # Player, opponent, ball
│  │  ├─ config/        # Gameplay tuning knobs
│  │  ├─ assets/        # Asset registries and pack mapping
│  │  └─ ui/            # Pause menu, coaching overlay, settings UI
│  └─ main.ts           # App/game bootstrap
├─ public/
│  └─ assets/cc0/       # Optional CC0 media pack
├─ tests/
│  ├─ integration/      # Cross-system gameplay flow tests
│  └─ *.test.ts         # Unit tests for core systems
├─ scripts/             # Validation scripts (asset policy, coverage checks)
├─ docs/                # Blueprint/testing/assets runbooks
└─ .github/workflows/   # CI checks
```

### Where to tweak gameplay quickly

- `src/game/config/shotConfig.ts`: shot identity, timing windows, pressure effects, advanced modifiers.
- `src/game/config/aiConfig.ts`: AI reaction/movement/error profiles and tactical personality tuning.
- `src/game/config/matchConfig.ts`: serve/rally multipliers, pre-serve constraints, match defaults.
- `src/game/systems/ContactSystem.ts`: strike computation and shot-quality estimation.
- `src/game/systems/RulesEngine.ts` + `src/game/systems/BounceRules.ts`: tennis legality and point-end decisions.

## Docs

- `docs/GAME_BLUEPRINT.md`: high-level game direction and system boundaries
- `docs/TESTING_STRATEGY.md`: test scope and command matrix
- `docs/THIRD_PARTY_ASSETS.md`: CC0 asset ledger and attribution
- `docs/ASSET_PACK_OPERATIONS.md`: CC0 asset maintenance runbook

## License and assets

- Source code: MIT (`LICENSE`)
- Third-party CC0 assets under `public/assets/cc0` are tracked and validated via `bun run check:cc0-assets`

## Note

`package.json` intentionally keeps `"private": true` to avoid accidental npm publication.
