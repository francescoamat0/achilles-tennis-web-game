import Phaser from 'phaser'
import { Player } from '../entities/Player'
import { Ball } from '../entities/Ball'
import { courtDimensions, courtPalette, playerTuning, worldBounds } from '../config/gameConfig'
import { controlsTuning } from '../config/controlsConfig'
import { rulesTuning } from '../config/rulesConfig'
import {
  type ShotType,
  type TimingQuality,
  shotTypeTuning,
  timingQualityTuning,
  timingTuning,
} from '../config/shotConfig'

export class CourtScene extends Phaser.Scene {
  private player!: Player
  private ball!: Ball
  private debugText!: Phaser.GameObjects.Text
  private aimGuide!: Phaser.GameObjects.Graphics
  private hitFlashRemainingMs = 0
  private playerMovementBounds!: Phaser.Geom.Rectangle
  private shotActive = false
  private bouncesSinceHit = 0
  private ruleState = 'IDLE'
  private ruleDetail = 'Press click/space to hit'
  private lastTimingQuality: TimingQuality = 'perfect'
  private lastTimingDeltaMs = 0
  private lastShotType: ShotType = 'flat'
  private lastHitTimestampMs = 0

  constructor() {
    super('CourtScene')
  }

  public create(): void {
    this.physics.world.setBounds(0, 0, worldBounds.width, worldBounds.height)
    this.playerMovementBounds = this.getPlayerMovementBounds()

    this.createPlayerTexture()
    this.drawCourt()

    this.player = new Player(this, worldBounds.width / 2, worldBounds.height - 180)
    this.player.setMovementBounds(this.playerMovementBounds)
    this.ball = new Ball(this, worldBounds.width / 2, worldBounds.height - 250)
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08)
    this.cameras.main.setDeadzone(80, 80)

    this.createDebugOverlay()
    this.createAimGuide()
    this.lastHitTimestampMs = this.time.now - timingTuning.idealSwingIntervalMs
  }

  public update(_: number, delta: number): void {
    this.player.update(delta)
    this.updateBallFromHitInput()
    this.ball.update(delta)
    this.resolveNetCollisionAndRules()
    this.resolveBounceRules()
    this.drawAimGuide()
    this.updateHitFlash(delta)
    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    this.debugText.setText([
      `FPS: ${Math.round(this.game.loop.actualFps)}`,
      `Player: (${this.player.x.toFixed(1)}, ${this.player.y.toFixed(1)})`,
      `Aim: ${this.player.getAimAngleDegrees().toFixed(1)} deg`,
      `Hit: ${this.getHitStateText()}`,
      `Shot: ${this.lastShotType} timing=${this.lastTimingQuality} (${this.lastTimingDeltaMs.toFixed(0)}ms)`,
      `Ball: (${ballPosition.x.toFixed(1)}, ${ballPosition.y.toFixed(1)}) z=${this.ball.getHeight().toFixed(1)}`,
      `BallVel: (${ballVelocity.x.toFixed(1)}, ${ballVelocity.y.toFixed(1)}, ${ballVelocity.z.toFixed(1)})`,
      `BallSpeed: ${this.ball.getSpeed2D().toFixed(1)} bounces=${this.ball.getBounceCount()}`,
      `Rule: ${this.ruleState}`,
      `RuleDetail: ${this.ruleDetail}`,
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
    const netLeft = centerX - halfOuterW
    const netWidth = width
    const netHeight = 12
    const meshTop = netY - netHeight / 2
    const meshBottom = netY + netHeight / 2

    g.fillStyle(courtPalette.net, 0.95)
    g.fillRect(netLeft, meshTop, netWidth, netHeight)

    g.lineStyle(2, courtPalette.netPost, 1)
    g.lineBetween(netLeft - 6, netY - 28, netLeft - 6, netY + 28)
    g.lineBetween(netLeft + netWidth + 6, netY - 28, netLeft + netWidth + 6, netY + 28)

    g.lineStyle(1, courtPalette.netPost, 0.25)
    for (let x = netLeft + 8; x < netLeft + netWidth; x += 16) {
      g.lineBetween(x, meshTop, x, meshBottom)
    }
    g.lineStyle(1, courtPalette.netPost, 0.35)
    g.lineBetween(netLeft, netY, netLeft + netWidth, netY)

    this.add.rectangle(centerX, centerY + 10, width + 10, 22, 0x20322d, 0.16).setDepth(-1)
  }

  private createPlayerTexture(): void {
    if (this.textures.exists('player')) {
      return
    }

    const size = 64
    const g = this.add.graphics()
    g.setVisible(false)

    const centerX = size / 2

    g.fillStyle(courtPalette.playerShadow, 0.26)
    g.fillEllipse(centerX, 46, 30, 12)

    g.lineStyle(2, courtPalette.playerOutline, 1)
    g.fillStyle(courtPalette.playerFill, 1)
    g.fillRoundedRect(centerX - 10, 24, 20, 18, 7)
    g.strokeRoundedRect(centerX - 10, 24, 20, 18, 7)

    g.fillStyle(courtPalette.playerOutline, 0.88)
    g.fillRoundedRect(centerX - 7, 40, 5, 10, 2)
    g.fillRoundedRect(centerX + 2, 40, 5, 10, 2)

    g.fillStyle(0xffe0a6, 1)
    g.fillCircle(centerX, 18, 7)
    g.lineStyle(2, courtPalette.playerOutline, 1)
    g.strokeCircle(centerX, 18, 7)

    g.generateTexture('player', size, size)
    g.destroy()
  }

  private createDebugOverlay(): void {
    const panel = this.add.rectangle(16, 16, 540, 196, 0x0f1b18, 0.76)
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

    const nowMs = this.time.now
    const shotType = this.player.getSelectedShotType()
    const timingQuality = this.getTimingQuality(nowMs)
    const shotTimingSeverity = this.getTimingSeverity(nowMs, timingQuality)
    const timingProfile = timingQualityTuning[timingQuality]
    const shotProfile = shotTypeTuning[shotType]

    const powerMultiplier = Phaser.Math.Linear(1, timingProfile.powerMultiplier, shotTimingSeverity)
    const timingVerticalMultiplier = Phaser.Math.Linear(1, timingProfile.verticalMultiplier, shotTimingSeverity)
    const jitterDegrees = Phaser.Math.Linear(0.8, timingProfile.accuracyJitterDeg, shotTimingSeverity)
    const jitterRadians = Phaser.Math.DegToRad(Phaser.Math.FloatBetween(-jitterDegrees, jitterDegrees))

    const launchDirection = this.player.getAimDirection().clone().rotate(jitterRadians)
    if (launchDirection.y > -0.15) {
      launchDirection.y = -0.15
      launchDirection.normalize()
    }
    const launchX = this.player.x + launchDirection.x * 24
    const launchY = this.player.y + launchDirection.y * 24
    this.ball.launch(
      launchX,
      launchY,
      launchDirection,
      shotProfile.speedMultiplier * powerMultiplier,
      shotProfile.verticalMultiplier * timingVerticalMultiplier,
      shotProfile.bounceMultiplier,
      shotProfile.dragMultiplier,
    )
    this.shotActive = true
    this.bouncesSinceHit = 0
    this.lastShotType = shotType
    this.lastTimingQuality = timingQuality
    this.lastTimingDeltaMs = nowMs - this.lastHitTimestampMs - timingTuning.idealSwingIntervalMs
    this.lastHitTimestampMs = nowMs
    this.ruleState = 'SHOT_LIVE'
    this.ruleDetail = `Waiting first bounce (${shotType}, ${timingQuality})`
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

  private getPlayerMovementBounds(): Phaser.Geom.Rectangle {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterW = courtDimensions.width / 2
    const halfOuterH = courtDimensions.height / 2
    const minX = centerX - halfOuterW + playerTuning.boundsPadding
    const maxX = centerX + halfOuterW - playerTuning.boundsPadding
    const minY = centerY + playerTuning.netClearance
    const maxY = centerY + halfOuterH - playerTuning.boundsPadding

    return new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY)
  }

  private resolveNetCollisionAndRules(): void {
    if (!this.shotActive) {
      return
    }

    const netY = worldBounds.height / 2
    const didHitNet = this.ball.resolveNetCollision(
      netY,
      rulesTuning.netHalfThickness,
      rulesTuning.netHeight,
      rulesTuning.netBounceDampingX,
      rulesTuning.netBounceDampingY,
      rulesTuning.netBounceDampingZ,
      rulesTuning.minNetPopHeight,
    )

    if (!didHitNet) {
      return
    }

    this.shotActive = false
    this.ruleState = 'NET_TOUCH'
    this.ruleDetail = 'Ball contacted net'
  }

  private resolveBounceRules(): void {
    if (!this.shotActive || !this.ball.didBounceThisFrame()) {
      return
    }

    this.bouncesSinceHit += 1
    const bouncePoint = this.ball.getLastBouncePosition()
    const inBounds = this.isInsideSinglesCourt(bouncePoint)
    const onOpponentHalf = bouncePoint.y < worldBounds.height / 2

    if (!inBounds) {
      this.shotActive = false
      this.ruleState = 'OUT'
      this.ruleDetail = `Bounce out at (${bouncePoint.x.toFixed(0)}, ${bouncePoint.y.toFixed(0)})`
      return
    }

    if (this.bouncesSinceHit === 1) {
      if (onOpponentHalf) {
        this.ruleState = 'LEGAL_BOUNCE'
        this.ruleDetail = 'First bounce on opponent half'
      } else {
        this.shotActive = false
        this.ruleState = 'FAULT'
        this.ruleDetail = 'First bounce on player half'
      }
      return
    }

    this.shotActive = false
    this.ruleState = 'DOUBLE_BOUNCE'
    this.ruleDetail = 'Rally ended on second bounce'
  }

  private isInsideSinglesCourt(point: Phaser.Math.Vector2): boolean {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterH = courtDimensions.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2

    const minX = centerX - halfSinglesW
    const maxX = centerX + halfSinglesW
    const minY = centerY - halfOuterH
    const maxY = centerY + halfOuterH

    return point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY
  }

  private getTimingQuality(nowMs: number): TimingQuality {
    const intervalMs = nowMs - this.lastHitTimestampMs
    const deltaMs = intervalMs - timingTuning.idealSwingIntervalMs

    if (Math.abs(deltaMs) <= timingTuning.perfectWindowMs) {
      return 'perfect'
    }

    return deltaMs < 0 ? 'early' : 'late'
  }

  private getTimingSeverity(nowMs: number, timingQuality: TimingQuality): number {
    if (timingQuality === 'perfect') {
      return 0
    }

    const intervalMs = nowMs - this.lastHitTimestampMs
    const deltaFromPerfect = Math.max(
      0,
      Math.abs(intervalMs - timingTuning.idealSwingIntervalMs) - timingTuning.perfectWindowMs,
    )

    if (timingQuality === 'early') {
      return Phaser.Math.Clamp(deltaFromPerfect / timingTuning.earlyMaxPenaltyMs, 0.2, 1)
    }

    return Phaser.Math.Clamp(deltaFromPerfect / timingTuning.lateMaxPenaltyMs, 0.2, 1)
  }
}
