import Phaser from 'phaser'
import { Player } from '../entities/Player'
import { Ball } from '../entities/Ball'
import { courtDimensions, courtPalette, playerTuning, worldBounds } from '../config/gameConfig'
import { controlsTuning } from '../config/controlsConfig'

export class CourtScene extends Phaser.Scene {
  private player!: Player
  private ball!: Ball
  private debugText!: Phaser.GameObjects.Text
  private aimGuide!: Phaser.GameObjects.Graphics
  private hitFlashRemainingMs = 0

  constructor() {
    super('CourtScene')
  }

  public create(): void {
    this.physics.world.setBounds(0, 0, worldBounds.width, worldBounds.height)

    this.createPlayerTexture()
    this.drawCourt()

    this.player = new Player(this, worldBounds.width / 2, worldBounds.height - 180)
    this.ball = new Ball(this, worldBounds.width / 2, worldBounds.height - 250)
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08)
    this.cameras.main.setDeadzone(80, 80)

    this.createDebugOverlay()
    this.createAimGuide()
  }

  public update(_: number, delta: number): void {
    this.player.update(delta)
    this.updateBallFromHitInput()
    this.ball.update(delta)
    this.drawAimGuide()
    this.updateHitFlash(delta)
    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    this.debugText.setText([
      `FPS: ${Math.round(this.game.loop.actualFps)}`,
      `Player: (${this.player.x.toFixed(1)}, ${this.player.y.toFixed(1)})`,
      `Aim: ${this.player.getAimAngleDegrees().toFixed(1)} deg`,
      `Hit: ${this.getHitStateText()}`,
      `Ball: (${ballPosition.x.toFixed(1)}, ${ballPosition.y.toFixed(1)}) z=${this.ball.getHeight().toFixed(1)}`,
      `BallVel: (${ballVelocity.x.toFixed(1)}, ${ballVelocity.y.toFixed(1)}, ${ballVelocity.z.toFixed(1)})`,
      `BallSpeed: ${this.ball.getSpeed2D().toFixed(1)} bounces=${this.ball.getBounceCount()}`,
    ])
  }

  private drawCourt(): void {
    const g = this.add.graphics()
    const stroke = courtDimensions.lineWidth
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const { width, height, singlesWidth, serviceLineOffset, centerMarkLength } = courtDimensions

    const halfOuterW = width / 2
    const halfOuterH = height / 2
    const halfSinglesW = singlesWidth / 2

    g.fillStyle(courtPalette.courtOuter, 1)
    g.fillRoundedRect(centerX - halfOuterW, centerY - halfOuterH, width, height, 20)

    g.fillStyle(courtPalette.courtInner, 1)
    g.fillRoundedRect(centerX - halfSinglesW, centerY - halfOuterH, singlesWidth, height, 16)

    g.lineStyle(stroke, courtPalette.line, 1)

    g.strokeRoundedRect(centerX - halfOuterW, centerY - halfOuterH, width, height, 20)
    g.strokeRoundedRect(centerX - halfSinglesW, centerY - halfOuterH, singlesWidth, height, 16)

    g.lineBetween(centerX - halfSinglesW, centerY, centerX + halfSinglesW, centerY)

    const serviceTopY = centerY - serviceLineOffset
    const serviceBottomY = centerY + serviceLineOffset
    g.lineBetween(centerX - halfSinglesW, serviceTopY, centerX + halfSinglesW, serviceTopY)
    g.lineBetween(centerX - halfSinglesW, serviceBottomY, centerX + halfSinglesW, serviceBottomY)

    g.lineBetween(centerX, serviceTopY, centerX, serviceBottomY)

    g.lineBetween(centerX, centerY - halfOuterH, centerX, centerY - halfOuterH + centerMarkLength)
    g.lineBetween(centerX, centerY + halfOuterH - centerMarkLength, centerX, centerY + halfOuterH)

    const netY = centerY
    g.lineStyle(6, courtPalette.netPost, 1)
    g.lineBetween(centerX - halfOuterW - 6, netY - 24, centerX - halfOuterW - 6, netY + 24)
    g.lineBetween(centerX + halfOuterW + 6, netY - 24, centerX + halfOuterW + 6, netY + 24)

    g.lineStyle(3, courtPalette.net, 0.95)
    g.lineBetween(centerX - halfOuterW, netY, centerX + halfOuterW, netY)

    this.add.rectangle(centerX, centerY + 10, width + 10, 22, 0x20322d, 0.16).setDepth(-1)
  }

  private createPlayerTexture(): void {
    if (this.textures.exists('player')) {
      return
    }

    const size = 64
    const g = this.add.graphics()
    g.setVisible(false)

    g.fillStyle(courtPalette.playerShadow, 0.25)
    g.fillEllipse(size / 2, size * 0.64, playerTuning.radius * 1.4, playerTuning.radius * 0.9)

    g.lineStyle(3, courtPalette.playerOutline, 1)
    g.fillStyle(courtPalette.playerFill, 1)
    g.fillCircle(size / 2, size / 2, playerTuning.radius)
    g.strokeCircle(size / 2, size / 2, playerTuning.radius)

    g.generateTexture('player', size, size)
    g.destroy()
  }

  private createDebugOverlay(): void {
    const panel = this.add.rectangle(16, 16, 560, 178, 0x0f1b18, 0.82)
    panel.setOrigin(0, 0)
    panel.setStrokeStyle(2, 0x2a4e45, 1)
    panel.setScrollFactor(0)

    this.debugText = this.add
      .text(24, 24, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: courtPalette.debugText,
      })
      .setScrollFactor(0)
  }

  private updateBallFromHitInput(): void {
    if (!this.player.wasHitTriggeredThisFrame()) {
      return
    }

    const aimDirection = this.player.getAimDirection()
    const launchX = this.player.x + aimDirection.x * 24
    const launchY = this.player.y + aimDirection.y * 24
    this.ball.launch(launchX, launchY, aimDirection)
  }

  private createAimGuide(): void {
    this.aimGuide = this.add.graphics()
  }

  private drawAimGuide(): void {
    this.aimGuide.clear()

    const aimDirection = this.player.getAimDirection()
    const startX = this.player.x
    const startY = this.player.y
    const endX = startX + aimDirection.x * controlsTuning.aimLineLength
    const endY = startY + aimDirection.y * controlsTuning.aimLineLength
    const isHitActive = this.player.isHitting() || this.hitFlashRemainingMs > 0
    const lineColor = isHitActive ? courtPalette.hitActive : courtPalette.aimGuide

    this.aimGuide.lineStyle(3, lineColor, 0.95)
    this.aimGuide.lineBetween(startX, startY, endX, endY)
    this.aimGuide.lineStyle(2, courtPalette.playerOutline, 1)
    this.aimGuide.strokeCircle(endX, endY, controlsTuning.reticleRadius)
    this.aimGuide.fillStyle(courtPalette.aimReticle, 0.55)
    this.aimGuide.fillCircle(endX, endY, controlsTuning.reticleRadius * 0.42)
  }

  private updateHitFlash(deltaMs: number): void {
    if (this.player.wasHitTriggeredThisFrame()) {
      this.hitFlashRemainingMs = controlsTuning.hitDurationMs
    } else {
      this.hitFlashRemainingMs = Math.max(0, this.hitFlashRemainingMs - deltaMs)
    }
  }

  private getHitStateText(): string {
    if (this.player.isHitting()) {
      return 'ACTIVE'
    }

    const cooldownRemaining = this.player.getHitCooldownRemainingMs()
    if (cooldownRemaining > 0) {
      return `COOLDOWN ${Math.ceil(cooldownRemaining)}ms`
    }

    return 'READY'
  }
}
