import Phaser from 'phaser'
import { aiDifficultyTuning } from '../config/aiConfig'
import type { MatchOptions } from '../types/MatchOptions'

export class SettingsPanel {
  private readonly container: Phaser.GameObjects.Container
  private readonly bg: Phaser.GameObjects.Rectangle
  private readonly text: Phaser.GameObjects.Text

  constructor(scene: Phaser.Scene, x: number, y: number, width = 420) {
    this.bg = scene.add
      .rectangle(x, y, width, 224, 0x04152d, 0.88)
      .setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x355a93, 0.95)
      .setScrollFactor(0)
    this.text = scene.add
      .text(x - width / 2 + 14, y + 12, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#d3e6ff',
        lineSpacing: 3,
      })
      .setScrollFactor(0)
    this.container = scene.add.container(0, 0, [this.bg, this.text]).setDepth(1300)
  }

  public setState(options: MatchOptions): void {
    const difficultyProfile = aiDifficultyTuning[options.difficulty]
    this.text.setText([
      `Difficulty: ${options.difficulty.toUpperCase()}`,
      `AI profile: ${difficultyProfile.label} (${difficultyProfile.pressureResilience} pressure resilience)`,
      `AI detail: react ${difficultyProfile.reactionDelayMs}ms | move ${difficultyProfile.moveSpeed} | error ±${difficultyProfile.errorDeg}°`,
      `Mode: ${options.achillesMode ? "BROKEN ACHILLES'" : 'NORMAL'}`,
      `Coach hints: ${options.coachHints ? 'ON' : 'OFF'}`,
      `Trajectory aid: ${options.trajectoryAidIntensity.toUpperCase()}`,
      `Precision mode: ${options.precisionMode ? 'ON' : 'OFF'}`,
      `Asset pack: ${options.assetPackMode.toUpperCase()}`,
      `Debug overlay: ${options.debugEnabled ? 'ON' : 'OFF'}`,
      `Mix M/S/A/Mu: ${this.formatMix(options)}`,
    ])
  }

  public setVisible(visible: boolean): void {
    this.container.setVisible(visible)
  }

  public setDepth(depth: number): void {
    this.container.setDepth(depth)
  }

  public isVisible(): boolean {
    return this.container.visible
  }

  private formatMix(options: MatchOptions): string {
    const m = Math.round(options.audioMix.master * 100)
    const s = Math.round(options.audioMix.sfx * 100)
    const a = Math.round(options.audioMix.ambience * 100)
    const mu = Math.round(options.audioMix.music * 100)
    return `${m}/${s}/${a}/${mu}`
  }
}
