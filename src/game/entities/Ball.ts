import Phaser from 'phaser'
import { ballTuning } from '../config/ballConfig'
import { courtPalette, worldBounds } from '../config/gameConfig'

export class Ball {
  private readonly ballVisual: Phaser.GameObjects.Image
  private readonly shadowVisual: Phaser.GameObjects.Ellipse
  private readonly baseVisualScale: number
  private readonly velocity = new Phaser.Math.Vector3(0, 0, 0)
  private readonly position = new Phaser.Math.Vector2(0, 0)
  private readonly previousPosition = new Phaser.Math.Vector2(0, 0)
  private readonly lastBouncePosition = new Phaser.Math.Vector2(0, 0)
  private height = 0
  private previousHeight = 0
  private bounceCount = 0
  private bouncedThisFrame = false
  private bounceMultiplier = 1
  private dragMultiplier = 1
  private topSpin = 0
  private sideSpin = 0

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.position.set(x, y)
    this.previousPosition.set(x, y)

    if (!scene.textures.exists('tennis-ball')) {
      const size = 40
      const center = size / 2
      const radius = 16
      const graphics = scene.add.graphics()
      graphics.setVisible(false)
      graphics.fillStyle(0xcde944, 1)
      graphics.fillCircle(center, center, radius)
      graphics.fillStyle(0xe7f87a, 0.42)
      graphics.fillCircle(center - 4, center - 5, radius * 0.54)
      graphics.lineStyle(2.6, 0xf8fff3, 0.95)
      graphics.beginPath()
      graphics.arc(center - 7, center, 10, -1.02, 1.02, false)
      graphics.strokePath()
      graphics.beginPath()
      graphics.arc(center + 7, center, 10, Math.PI - 1.02, Math.PI + 1.02, false)
      graphics.strokePath()
      graphics.lineStyle(1.1, 0x8db132, 0.88)
      graphics.strokeCircle(center, center, radius - 0.6)
      graphics.generateTexture('tennis-ball', size, size)
      graphics.destroy()
    }

    this.shadowVisual = scene.add.ellipse(
      x,
      y,
      ballTuning.radius * 2.4,
      ballTuning.radius * 1.7,
      courtPalette.ballShadow,
      0.28,
    )
    this.ballVisual = scene.add.image(x, y, 'tennis-ball')
    this.baseVisualScale = (ballTuning.radius * 2) / this.ballVisual.width
    this.syncVisuals()
  }

  public launch(
    originX: number,
    originY: number,
    direction: Phaser.Math.Vector2,
    speedMultiplier = 1,
    verticalMultiplier = 1,
    bounceMultiplier = 1,
    dragMultiplier = 1,
    topSpin = 0,
    sideSpin = 0,
    launchHeight = 18,
  ): void {
    this.position.set(originX, originY)
    this.previousPosition.set(originX, originY)
    this.height = launchHeight
    this.previousHeight = this.height
    this.bouncedThisFrame = false
    this.bounceMultiplier = bounceMultiplier
    this.dragMultiplier = dragMultiplier
    this.topSpin = Phaser.Math.Clamp(topSpin, -ballTuning.maxSpin, ballTuning.maxSpin)
    this.sideSpin = Phaser.Math.Clamp(sideSpin, -ballTuning.maxSpin, ballTuning.maxSpin)
    this.velocity.set(
      direction.x * ballTuning.launchSpeed * speedMultiplier,
      direction.y * ballTuning.launchSpeed * speedMultiplier,
      ballTuning.launchVerticalSpeed * verticalMultiplier,
    )
    this.syncVisuals()
  }

  public place(
    x: number,
    y: number,
    height = 0,
    velocityX = 0,
    velocityY = 0,
    velocityZ = 0,
  ): void {
    this.position.set(x, y)
    this.previousPosition.set(x, y)
    this.lastBouncePosition.set(x, y)
    this.height = height
    this.previousHeight = height
    this.velocity.set(velocityX, velocityY, velocityZ)
    this.bouncedThisFrame = false
    this.bounceMultiplier = 1
    this.dragMultiplier = 1
    this.topSpin = 0
    this.sideSpin = 0
    this.syncVisuals()
  }

  public update(deltaMs: number): void {
    const deltaSeconds = deltaMs / 1000
    this.previousPosition.copy(this.position)
    this.previousHeight = this.height
    this.bouncedThisFrame = false

    const airDragFactor = Math.max(0, 1 - ballTuning.airDragPerSecond * deltaSeconds)
    this.velocity.x *= airDragFactor
    this.velocity.y *= airDragFactor
    this.velocity.z -= (ballTuning.gravity + this.topSpin * ballTuning.topspinGravityInfluence) * deltaSeconds
    this.velocity.x += this.sideSpin * ballTuning.sidespinCurveInfluence * deltaSeconds

    this.position.x += this.velocity.x * deltaSeconds
    this.position.y += this.velocity.y * deltaSeconds
    this.height += this.velocity.z * deltaSeconds

    const spinDecay = Phaser.Math.Clamp(ballTuning.spinDecayAirPerSecond * deltaSeconds, 0, 1)
    this.topSpin = Phaser.Math.Linear(this.topSpin, 0, spinDecay)
    this.sideSpin = Phaser.Math.Linear(this.sideSpin, 0, spinDecay)

    const touchedGround = this.height <= 0 && this.previousHeight > 0
    if (touchedGround) {
      this.height = 0
      this.bouncedThisFrame = true
      this.lastBouncePosition.copy(this.position)
      this.bounceCount += 1
      if (Math.abs(this.velocity.z) <= ballTuning.minBounceVerticalSpeed) {
        this.velocity.z = 0
      } else {
        this.velocity.z = -this.velocity.z * ballTuning.bounceDamping * this.bounceMultiplier
      }
      this.velocity.x *= ballTuning.groundDrag * this.dragMultiplier
      this.velocity.y *= ballTuning.groundDrag * this.dragMultiplier

      const bounceSpeedMul = Phaser.Math.Clamp(
        1 + this.topSpin * ballTuning.topspinBounceSpeedFactor,
        0.72,
        1.28,
      )
      this.velocity.x *= bounceSpeedMul
      this.velocity.y *= bounceSpeedMul
      this.velocity.x += this.sideSpin * ballTuning.sidespinBounceKick
      this.topSpin *= ballTuning.spinDecayOnBounce
      this.sideSpin *= ballTuning.spinDecayOnBounce
    } else if (this.height < 0) {
      this.height = 0
    }

    this.resolveWorldBounds()
    this.syncVisuals()
  }

  public getPosition(): Phaser.Math.Vector2 {
    return this.position.clone()
  }

  public getPreviousPosition(): Phaser.Math.Vector2 {
    return this.previousPosition.clone()
  }

  public getHeight(): number {
    return this.height
  }

  public getPreviousHeight(): number {
    return this.previousHeight
  }

  public getVelocity(): Phaser.Math.Vector3 {
    return this.velocity.clone()
  }

  public getSpeed2D(): number {
    return Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.y * this.velocity.y)
  }

  public getBounceCount(): number {
    return this.bounceCount
  }

  public didBounceThisFrame(): boolean {
    return this.bouncedThisFrame
  }

  public getLastBouncePosition(): Phaser.Math.Vector2 {
    return this.lastBouncePosition.clone()
  }

  public getTopSpin(): number {
    return this.topSpin
  }

  public getSideSpin(): number {
    return this.sideSpin
  }

  public resolveNetCollision(
    netY: number,
    netHalfThickness: number,
    netHeight: number,
    bounceDampingX: number,
    bounceDampingY: number,
    bounceDampingZ: number,
    minNetPopHeight: number,
  ): boolean {
    const segmentTop = Math.min(this.previousPosition.y, this.position.y)
    const segmentBottom = Math.max(this.previousPosition.y, this.position.y)
    const intersectsNetBand = segmentBottom >= netY - netHalfThickness && segmentTop <= netY + netHalfThickness
    const lowEnoughForNet = Math.max(this.previousHeight, this.height) <= netHeight

    if (!intersectsNetBand || !lowEnoughForNet) {
      return false
    }

    const movingTowardTop = this.velocity.y < 0
    if (movingTowardTop) {
      this.position.y = netY + netHalfThickness + ballTuning.radius
    } else {
      this.position.y = netY - netHalfThickness - ballTuning.radius
    }

    this.velocity.y *= -bounceDampingY
    this.velocity.x *= bounceDampingX
    this.velocity.z *= bounceDampingZ
    this.topSpin *= 0.62
    this.sideSpin *= 0.62
    if (this.velocity.z < minNetPopHeight) {
      this.velocity.z = minNetPopHeight
    }

    this.height = Math.max(0, this.height * 0.75)
    this.syncVisuals()
    return true
  }

  private resolveWorldBounds(): void {
    const radius = ballTuning.radius
    const minX = radius
    const maxX = worldBounds.width - radius
    const minY = -ballTuning.backBoundaryMargin
    const maxY = worldBounds.height + ballTuning.backBoundaryMargin

    if (this.position.x < minX) {
      this.position.x = minX
      this.velocity.x = Math.abs(this.velocity.x) * ballTuning.worldBounceDamping
    } else if (this.position.x > maxX) {
      this.position.x = maxX
      this.velocity.x = -Math.abs(this.velocity.x) * ballTuning.worldBounceDamping
    }

    if (this.position.y < minY) {
      this.position.y = minY
      this.velocity.y = Math.abs(this.velocity.y) * ballTuning.worldBounceDamping
    } else if (this.position.y > maxY) {
      this.position.y = maxY
      this.velocity.y = -Math.abs(this.velocity.y) * ballTuning.worldBounceDamping
    }
  }

  private syncVisuals(): void {
    const clampedHeight = Math.min(this.height, ballTuning.maxTrackedHeight)
    const heightRatio = clampedHeight / ballTuning.maxTrackedHeight
    const screenOffsetY = clampedHeight * ballTuning.heightToScreenOffset
    const speed2D = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.y * this.velocity.y)
    const speedRatio = Phaser.Math.Clamp(speed2D / ballTuning.visualSpeedReference, 0, 1)
    const spinVisualRatio = Phaser.Math.Clamp(
      (Math.abs(this.topSpin) + Math.abs(this.sideSpin) * 0.62) / (ballTuning.maxSpin * 1.2),
      0,
      1,
    )
    const motionStretch = speedRatio * ballTuning.maxMotionStretch
    const ballScale = 1 + heightRatio * ballTuning.maxVisualScaleBoost + speedRatio * 0.16
    const shadowScale = 1 - heightRatio * ballTuning.maxShadowShrink
    const shadowAlpha = Phaser.Math.Clamp(
      Phaser.Math.Linear(0.26, 0.09, heightRatio) + speedRatio * ballTuning.fastShotShadowBoost,
      0.08,
      0.34,
    )
    const speedScaleX = ballScale * (1 + motionStretch * 0.78)
    const speedScaleY = ballScale * (1 - motionStretch * 0.52)
    const motionBearing = Math.atan2(this.velocity.y, this.velocity.x)
    const spinRotation = (this.sideSpin * 1.22 + this.topSpin * 0.52) *
      Phaser.Math.DegToRad(ballTuning.spinVisualRotationDeg)
    const visualRotation = motionBearing * 0.1 + spinRotation * (0.5 + spinVisualRatio * 0.7)
    const visualAlpha = Phaser.Math.Clamp(0.88 + speedRatio * 0.14, 0.86, 1)

    this.shadowVisual.setPosition(this.position.x, this.position.y)
    this.shadowVisual.setScale(shadowScale)
    this.shadowVisual.setAlpha(shadowAlpha)
    this.shadowVisual.setDepth(this.position.y - 1)

    this.ballVisual.setPosition(this.position.x, this.position.y - screenOffsetY)
    this.ballVisual.setScale(this.baseVisualScale * speedScaleX, this.baseVisualScale * speedScaleY)
    this.ballVisual.setRotation(visualRotation)
    this.ballVisual.setAlpha(visualAlpha)
    this.ballVisual.setDepth(this.position.y - screenOffsetY + 1)
  }
}
