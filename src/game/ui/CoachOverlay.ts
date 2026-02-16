import Phaser from 'phaser'
import { worldBounds } from '../config/gameConfig'

export class CoachOverlay {
  private readonly container: Phaser.GameObjects.Container
  private readonly background: Phaser.GameObjects.Rectangle
  private readonly text: Phaser.GameObjects.Text

  constructor(scene: Phaser.Scene) {
    this.background = scene.add
      .rectangle(worldBounds.width / 2, worldBounds.height - 42, 760, 34, 0x04162f, 0.84)
      .setStrokeStyle(1, 0x3f6fb8, 0.9)
      .setScrollFactor(0)
    this.text = scene.add
      .text(worldBounds.width / 2, worldBounds.height - 42, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#d6e8ff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
    this.container = scene.add.container(0, 0, [this.background, this.text]).setDepth(1200)
    this.container.setVisible(false)
  }

  public setPrompt(prompt: string | null): void {
    if (!prompt) {
      this.container.setVisible(false)
      return
    }

    this.text.setText(prompt)
    const width = Phaser.Math.Clamp(this.text.width + 32, 320, 880)
    this.background.width = width
    this.container.setVisible(true)
  }

  public setVisible(visible: boolean): void {
    this.container.setVisible(visible)
  }
}
