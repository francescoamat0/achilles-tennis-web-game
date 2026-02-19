import Phaser from 'phaser'
import { worldBounds } from '../config/gameConfig'
import type { AIDifficulty } from '../config/aiConfig'
import { assetPackModes, type TrajectoryAidIntensity } from '../config/matchConfig'
import { resolveVisualSampleKey } from '../assets/visualSampleConfig'
import { loadPersistedMatchOptions, persistMatchOptions } from '../persistence/matchOptionsStorage'
import { cloneMatchOptions, createDefaultMatchOptions, type MatchOptions } from '../types/MatchOptions'

type MenuField =
  | 'start'
  | 'difficulty'
  | 'mode'
  | 'coach'
  | 'trajectory'
  | 'precision'
  | 'asset_pack'
  | 'debug'

export class MenuScene extends Phaser.Scene {
  private options: MatchOptions = createDefaultMatchOptions()
  private selectionIndex = 0
  private readonly fields: MenuField[] = [
    'start',
    'difficulty',
    'mode',
    'coach',
    'trajectory',
    'precision',
    'asset_pack',
    'debug',
  ]
  private readonly optionTexts: Phaser.GameObjects.Text[] = []
  private controlsHelpBg: Phaser.GameObjects.Rectangle | null = null
  private controlsHelpGloss: Phaser.GameObjects.Image | null = null
  private startPlayIcon: Phaser.GameObjects.Image | null = null
  private menuKeys:
    | {
        up: Phaser.Input.Keyboard.Key
        down: Phaser.Input.Keyboard.Key
        left: Phaser.Input.Keyboard.Key
        right: Phaser.Input.Keyboard.Key
        enter: Phaser.Input.Keyboard.Key
        esc: Phaser.Input.Keyboard.Key
      }
    | null = null

  constructor() {
    super('MenuScene')
  }

  public init(data?: { options?: MatchOptions }): void {
    const source = data?.options ?? loadPersistedMatchOptions()
    this.options = cloneMatchOptions(source)
  }

  public create(): void {
    // Scene instances are reused by Phaser, so clear per-run references before recreating UI objects.
    this.optionTexts.length = 0
    this.selectionIndex = 0
    this.menuKeys = null

    this.add.rectangle(worldBounds.width / 2, worldBounds.height / 2, worldBounds.width, worldBounds.height, 0x061642, 1)
    this.add
      .text(worldBounds.width / 2, 68, "BROKEN ACHILLES' - TORINO FINALS", {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#ecf6ff',
      })
      .setOrigin(0.5)
    this.add
      .text(worldBounds.width / 2, 105, 'Single-player quick match', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#99bbe8',
      })
      .setOrigin(0.5)

    for (let i = 0; i < this.fields.length; i += 1) {
      const text = this.add
        .text(worldBounds.width / 2 - 300, 176 + i * 40, '', {
          fontFamily: 'monospace',
          fontSize: '24px',
          color: '#d6eaff',
        })
        .setOrigin(0, 0)
      this.optionTexts.push(text)
    }

    this.createControlsHelpPanel(worldBounds.width / 2 + 260, 174, 380)

    this.add
      .text(
        worldBounds.width / 2,
        worldBounds.height - 72,
        'UP/DOWN select  LEFT/RIGHT change  ENTER start  ESC also starts  |  H in match: controls',
        {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#9abce8',
        },
      )
      .setOrigin(0.5)

    this.refreshTexts()

    const keyboard = this.input.keyboard
    if (keyboard) {
      this.menuKeys = {
        up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        enter: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
        esc: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      }
    }
  }

  public update(): void {
    if (!this.menuKeys) {
      return
    }

    if (Phaser.Input.Keyboard.JustDown(this.menuKeys.up)) {
      this.selectionIndex = (this.selectionIndex + this.fields.length - 1) % this.fields.length
      this.refreshTexts()
    }
    if (Phaser.Input.Keyboard.JustDown(this.menuKeys.down)) {
      this.selectionIndex = (this.selectionIndex + 1) % this.fields.length
      this.refreshTexts()
    }

    const selected = this.fields[this.selectionIndex]
    if (Phaser.Input.Keyboard.JustDown(this.menuKeys.left)) {
      this.applyAdjustment(selected, -1)
    }
    if (Phaser.Input.Keyboard.JustDown(this.menuKeys.right)) {
      this.applyAdjustment(selected, 1)
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.menuKeys.enter) ||
      Phaser.Input.Keyboard.JustDown(this.menuKeys.esc)
    ) {
      this.startMatch()
    }
  }

  private applyAdjustment(field: MenuField, direction: -1 | 1): void {
    if (field === 'difficulty') {
      const values: AIDifficulty[] = ['easy', 'medium', 'hard']
      this.options.difficulty = this.cycle(values, this.options.difficulty, direction)
    } else if (field === 'mode') {
      this.options.achillesMode = !this.options.achillesMode
    } else if (field === 'coach') {
      this.options.coachHints = !this.options.coachHints
    } else if (field === 'trajectory') {
      const values: TrajectoryAidIntensity[] = ['off', 'normal', 'high']
      this.options.trajectoryAidIntensity = this.cycle(values, this.options.trajectoryAidIntensity, direction)
    } else if (field === 'precision') {
      this.options.precisionMode = !this.options.precisionMode
    } else if (field === 'asset_pack') {
      this.options.assetPackMode = this.cycle(assetPackModes, this.options.assetPackMode, direction)
    } else if (field === 'debug') {
      this.options.debugEnabled = !this.options.debugEnabled
    } else if (field === 'start') {
      this.startMatch()
      return
    }

    this.persistOptions()
    this.refreshTexts()
  }

  private refreshTexts(): void {
    const lines: Record<MenuField, string> = {
      start: 'Start Quick Match',
      difficulty: `Difficulty: ${this.formatDifficultyLabel(this.options.difficulty)}`,
      mode: `Mode: ${this.options.achillesMode ? "BROKEN ACHILLES'" : 'NORMAL'}`,
      coach: `Coach hints: ${this.options.coachHints ? 'ON' : 'OFF'}`,
      trajectory: `Trajectory aid: ${this.options.trajectoryAidIntensity.toUpperCase()}`,
      precision: `Precision mode: ${this.options.precisionMode ? 'ON' : 'OFF'}`,
      asset_pack: `Asset pack: ${this.options.assetPackMode.toUpperCase()}`,
      debug: `Debug overlay: ${this.options.debugEnabled ? 'ON' : 'OFF'}`,
    }

    for (let i = 0; i < this.fields.length; i += 1) {
      const field = this.fields[i]
      const isSelected = i === this.selectionIndex
      const prefix = isSelected ? '▶ ' : '  '
      this.optionTexts[i].setText(`${prefix}${lines[field]}`)
      this.optionTexts[i].setColor(isSelected ? '#f8fdff' : '#b6cfee')
    }

    this.refreshAssetPackStyling()
  }

  private startMatch(): void {
    this.persistOptions()
    this.scene.start('CourtScene', { options: cloneMatchOptions(this.options) })
  }

  private cycle<T>(values: readonly T[], current: T, direction: -1 | 1): T {
    const index = values.indexOf(current)
    const next = (index + direction + values.length) % values.length
    return values[next]
  }

  private formatDifficultyLabel(difficulty: AIDifficulty): string {
    return difficulty[0].toUpperCase() + difficulty.slice(1)
  }

  private createControlsHelpPanel(x: number, y: number, width: number): void {
    const height = 236
    this.controlsHelpBg = this.add
      .rectangle(x, y, width, height, 0x04152d, 0.78)
      .setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x355a93, 0.9)
      .setScrollFactor(0)
    const panelKey = resolveVisualSampleKey(this, 'ui_panel')
    if (panelKey) {
      this.controlsHelpGloss = this.add
        .image(x, y + height / 2, panelKey)
        .setDisplaySize(width - 14, height - 12)
        .setAlpha(0.26)
        .setTint(0x79adff)
        .setScrollFactor(0)
        .setVisible(false)
    }
    this.add
      .text(x - width / 2 + 14, y + 10, this.getControlsHelpCopy(), {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#d3e6ff',
        lineSpacing: 3,
      })
      .setScrollFactor(0)

    const playIconKey = resolveVisualSampleKey(this, 'ui_icon_play')
    if (playIconKey) {
      this.startPlayIcon = this.add
        .image(worldBounds.width / 2 - 334, 192, playIconKey)
        .setOrigin(0.5)
        .setScale(0.15)
        .setAlpha(0.7)
        .setTint(0xd7ebff)
        .setScrollFactor(0)
        .setVisible(false)
    }
  }

  private getControlsHelpCopy(): string {
    return [
      'MATCH CONTROLS',
      'Move: WASD   Aim: Mouse',
      'Hit: Hold click/release or SPACE',
      'Shots: 1 flat   2 topspin   3 slice',
      'Serve slice: choose 3 before serve',
      'Q: backspin bias',
      'E: topspin bias',
      'SHIFT: pace',
      'CTRL: safety',
      'H: toggle in-match help card',
      'ESC: pause',
    ].join('\n')
  }

  private persistOptions(): void {
    persistMatchOptions(this.options)
  }

  private refreshAssetPackStyling(): void {
    const cc0Enabled = this.options.assetPackMode === 'cc0'
    if (this.controlsHelpBg) {
      this.controlsHelpBg.setFillStyle(0x04152d, cc0Enabled ? 0.64 : 0.78)
      this.controlsHelpBg.setStrokeStyle(1, cc0Enabled ? 0x5079bd : 0x355a93, 0.9)
    }
    if (this.controlsHelpGloss) {
      this.controlsHelpGloss.setVisible(cc0Enabled)
    }
    if (this.startPlayIcon) {
      this.startPlayIcon.setVisible(cc0Enabled)
      const startLine = this.optionTexts[0]
      this.startPlayIcon.setPosition(startLine.x - 22, startLine.y + 17)
      const selected = this.selectionIndex === 0
      this.startPlayIcon.setScale(selected ? 0.165 : 0.15)
      this.startPlayIcon.setAlpha(selected ? 0.92 : 0.68)
      this.startPlayIcon.setTint(selected ? 0xecf7ff : 0xd7ebff)
    }
  }
}
