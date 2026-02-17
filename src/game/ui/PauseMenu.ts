import Phaser from 'phaser'
import { worldBounds } from '../config/gameConfig'
import type { MatchOptions } from '../types/MatchOptions'
import { SettingsPanel } from './SettingsPanel'

export type PauseMenuAction =
  | 'resume'
  | 'restart'
  | 'toggle_debug'
  | 'toggle_coach'
  | 'toggle_precision'
  | 'cycle_asset_pack'
  | 'cycle_trajectory'
  | 'mix_master_up'
  | 'mix_master_down'
  | 'mix_sfx_up'
  | 'mix_sfx_down'
  | 'mix_ambience_up'
  | 'mix_ambience_down'
  | 'mix_music_up'
  | 'mix_music_down'

export class PauseMenu {
  private readonly container: Phaser.GameObjects.Container
  private readonly panel: Phaser.GameObjects.Rectangle
  private readonly title: Phaser.GameObjects.Text
  private readonly controls: Phaser.GameObjects.Text
  private readonly settingsPanel: SettingsPanel
  private readonly keys: {
    esc: Phaser.Input.Keyboard.Key
    resume: Phaser.Input.Keyboard.Key
    restart: Phaser.Input.Keyboard.Key
    debug: Phaser.Input.Keyboard.Key
    coach: Phaser.Input.Keyboard.Key
    precision: Phaser.Input.Keyboard.Key
    assetPack: Phaser.Input.Keyboard.Key
    trajectory: Phaser.Input.Keyboard.Key
    one: Phaser.Input.Keyboard.Key
    two: Phaser.Input.Keyboard.Key
    three: Phaser.Input.Keyboard.Key
    four: Phaser.Input.Keyboard.Key
    five: Phaser.Input.Keyboard.Key
    six: Phaser.Input.Keyboard.Key
    seven: Phaser.Input.Keyboard.Key
    eight: Phaser.Input.Keyboard.Key
  }
  private visible = false

  constructor(scene: Phaser.Scene) {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const panelW = 660
    const panelH = 448
    const settingsY = centerY - 144
    const controlsY = centerY + 48

    this.panel = scene.add
      .rectangle(centerX, centerY, panelW, panelH, 0x020f24, 0.94)
      .setStrokeStyle(2, 0x3a63a9, 0.95)
      .setScrollFactor(0)
    const panelChrome = scene.add.graphics().setScrollFactor(0)
    panelChrome.lineStyle(1, 0x274a88, 0.8)
    panelChrome.strokeRoundedRect(centerX - panelW / 2 + 14, centerY - panelH / 2 + 14, panelW - 28, panelH - 28, 10)

    this.title = scene.add
      .text(centerX, centerY - 205, 'PAUSED', {
        fontFamily: 'monospace',
        fontSize: '34px',
        color: '#f4fbff',
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
    const subtitle = scene.add
      .text(centerX, centerY - 170, 'Adjust settings or resume match', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#a9c3ea',
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)

    const controlsBg = scene.add
      .rectangle(centerX, controlsY, 600, 178, 0x03142d, 0.72)
      .setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x355a93, 0.9)
      .setScrollFactor(0)
    const controlsTitle = scene.add
      .text(centerX - 288, controlsY + 8, 'COMMANDS', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f2f8ff',
      })
      .setScrollFactor(0)

    this.controls = scene.add
      .text(centerX - 288, controlsY + 30, this.getControlLegend(), {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#b2cbef',
        lineSpacing: 4,
      })
      .setScrollFactor(0)
    this.settingsPanel = new SettingsPanel(scene, centerX, settingsY, 600)
    this.settingsPanel.setDepth(1410)

    this.container = scene.add
      .container(0, 0, [this.panel, panelChrome, this.title, subtitle, controlsBg, controlsTitle, this.controls])
      .setDepth(1400)
      .setVisible(false)
    this.settingsPanel.setVisible(false)

    const keyboard = scene.input.keyboard
    if (!keyboard) {
      throw new Error('Keyboard input is unavailable.')
    }
    this.keys = {
      esc: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      resume: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R),
      restart: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M),
      debug: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      coach: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C),
      precision: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P),
      assetPack: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      trajectory: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.T),
      one: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
      two: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
      three: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
      four: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
      five: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE),
      six: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SIX),
      seven: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SEVEN),
      eight: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.EIGHT),
    }
  }

  public open(options: MatchOptions): void {
    this.visible = true
    this.container.setVisible(true)
    this.settingsPanel.setVisible(true)
    this.settingsPanel.setState(options)
  }

  public close(): void {
    this.visible = false
    this.container.setVisible(false)
    this.settingsPanel.setVisible(false)
  }

  public isOpen(): boolean {
    return this.visible
  }

  public refresh(options: MatchOptions): void {
    if (!this.visible) {
      return
    }
    this.settingsPanel.setState(options)
  }

  public resolveAction(): PauseMenuAction | null {
    if (!this.visible) {
      return null
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.esc)) {
      return 'resume'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.resume)) {
      return 'resume'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.restart)) {
      return 'restart'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.debug)) {
      return 'toggle_debug'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.coach)) {
      return 'toggle_coach'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.precision)) {
      return 'toggle_precision'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.assetPack)) {
      return 'cycle_asset_pack'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.trajectory)) {
      return 'cycle_trajectory'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.one)) {
      return 'mix_master_down'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.two)) {
      return 'mix_master_up'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.three)) {
      return 'mix_sfx_down'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.four)) {
      return 'mix_sfx_up'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.five)) {
      return 'mix_ambience_down'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.six)) {
      return 'mix_ambience_up'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.seven)) {
      return 'mix_music_down'
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.eight)) {
      return 'mix_music_up'
    }

    return null
  }

  private getControlLegend(): string {
    return [
      '[R/ESC] Resume   [M] Restart',
      '[D] Debug   [C] Coach   [P] Precision   [T] Aid   [A] Asset pack',
      '[1/2] Master -/+',
      '[3/4] SFX -/+',
      '[5/6] Ambience -/+',
      '[7/8] Music -/+',
    ].join('\n')
  }
}
