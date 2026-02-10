import Phaser from 'phaser'
import { ballTuning } from '../config/ballConfig'
import { courtPalette, worldBounds } from '../config/gameConfig'

export class Ball {
  private readonly ballVisual: Phaser.GameObjects.Arc
  private readonly shadowVisual: Phaser.GameObjects.Ellipse
  private readonly velocity = new Phaser.Math.Vector3(0, 0, 0)
  private readonly position = new Phaser.Math.Vector2(0, 0)
  private height = 0
  private bounceCount = 0

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.position.set(x, y)

    this.shadowVisual = scene.add.ellipse(
      x,
      y,
      ballTuning.radius * 2.4,
      ballTuning.radius * 1.7,
      courtPalette.ballShadow,
      0.28,
    )
    this.ballVisual = scene.add.circle(x, y, ballTuning.radius, courtPalette.ballFill)
    this.ballVisual.setStrokeStyle(2, courtPalette.ballOutline, 1)
    this.syncVisuals()
  }

  public launch(originX: number, originY: number, direction: Phaser.Math.Vector2): void {
    this.position.set(originX, originY)
    this.height = 18
    this.velocity.set(
      direction.x * ballTuning.launchSpeed,
      direction.y * ballTuning.launchSpeed,
      ballTuning.launchVerticalSpeed,
    )
    this.syncVisuals()
  }

  public update(deltaMs: number): void {
    const deltaSeconds = deltaMs / 1000

    this.velocity.z -= ballTuning.gravity * deltaSeconds
    this.position.x += this.velocity.x * deltaSeconds
    this.position.y += this.velocity.y * deltaSeconds
    this.height += this.velocity.z * deltaSeconds

    if (this.height <= 0) {
      this.height = 0
      if (Math.abs(this.velocity.z) <= ballTuning.minBounceVerticalSpeed) {
        this.velocity.z = 0
      } else {
        this.velocity.z = -this.velocity.z * ballTuning.bounceDamping
        this.bounceCount += 1
      }
      this.velocity.x *= ballTuning.groundDrag
      this.velocity.y *= ballTuning.groundDrag
    }

    this.resolveWorldBounds()
    this.syncVisuals()
  }

  public getPosition(): Phaser.Math.Vector2 {
    return this.position.clone()
  }

  public getHeight(): number {
    return this.height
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

  private resolveWorldBounds(): void {
    const radius = ballTuning.radius
    const minX = radius
    const maxX = worldBounds.width - radius
    const minY = radius
    const maxY = worldBounds.height - radius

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
    const ballScale = 1 + heightRatio * ballTuning.maxVisualScaleBoost
    const shadowScale = 1 - heightRatio * ballTuning.maxShadowShrink
    const shadowAlpha = Phaser.Math.Linear(0.26, 0.09, heightRatio)

    this.shadowVisual.setPosition(this.position.x, this.position.y)
    this.shadowVisual.setScale(shadowScale)
    this.shadowVisual.setAlpha(shadowAlpha)
    this.shadowVisual.setDepth(this.position.y - 1)

    this.ballVisual.setPosition(this.position.x, this.position.y - screenOffsetY)
    this.ballVisual.setScale(ballScale)
    this.ballVisual.setDepth(this.position.y - screenOffsetY + 1)
  }
}
