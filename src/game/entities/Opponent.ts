import Phaser from 'phaser'

type OpponentPose = 'idle' | 'run_a' | 'run_b' | 'hit'

export class Opponent extends Phaser.Physics.Arcade.Sprite {
  private movementBounds: Phaser.Geom.Rectangle | null = null
  private movementSpeedMultiplier = 1
  private injuredModeEnabled = false
  private runCycleMs = 0
  private hitPoseRemainingMs = 0
  private currentPose: OpponentPose = 'idle'

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'opponent')

    scene.add.existing(this)
    scene.physics.add.existing(this)

    this.setCollideWorldBounds(true)
  }

  public moveToward(
    target: Phaser.Math.Vector2,
    speed: number,
    arriveDistance = 8,
    snapDistance = 3,
    deltaMs = 16,
  ): void {
    const direction = new Phaser.Math.Vector2(target.x - this.x, target.y - this.y)
    const distance = direction.length()

    if (distance <= snapDistance) {
      this.setPosition(target.x, target.y)
      this.stopMovement(deltaMs)
      this.applyMovementBounds()
      return
    }

    if (distance <= arriveDistance) {
      this.stopMovement(deltaMs)
      return
    }

    direction.scale(1 / distance).scale(speed * this.movementSpeedMultiplier)
    this.setVelocity(direction.x, direction.y)
    this.updateAnimationPose(direction, deltaMs)
    this.applyMovementBounds()
  }

  public stopMovement(deltaMs = 16): void {
    this.setVelocity(0, 0)
    this.updateAnimationPose(new Phaser.Math.Vector2(0, 0), deltaMs)
  }

  public setMovementBounds(bounds: Phaser.Geom.Rectangle): void {
    this.movementBounds = bounds
    this.applyMovementBounds()
  }

  public setMovementSpeedMultiplier(multiplier: number): void {
    this.movementSpeedMultiplier = Phaser.Math.Clamp(multiplier, 0.75, 1.2)
  }

  public setInjuredMode(enabled: boolean): void {
    this.injuredModeEnabled = enabled
    this.setTexture(this.resolveTextureKey(this.currentPose))
    this.setAngle(enabled ? 1.2 : 0)
  }

  public triggerHitPose(durationMs = 110): void {
    this.hitPoseRemainingMs = Math.max(this.hitPoseRemainingMs, durationMs)
  }

  private applyMovementBounds(): void {
    if (!this.movementBounds) {
      return
    }

    const clampedX = Phaser.Math.Clamp(this.x, this.movementBounds.left, this.movementBounds.right)
    const clampedY = Phaser.Math.Clamp(this.y, this.movementBounds.top, this.movementBounds.bottom)

    if (clampedX !== this.x) {
      this.x = clampedX
      this.setVelocityX(0)
    }
    if (clampedY !== this.y) {
      this.y = clampedY
      this.setVelocityY(0)
    }
  }

  private updateAnimationPose(direction: Phaser.Math.Vector2, deltaMs: number): void {
    this.hitPoseRemainingMs = Math.max(0, this.hitPoseRemainingMs - deltaMs)
    const speed = direction.length()
    const moving = speed > 6
    if (moving) {
      const cycleMul = Phaser.Math.Clamp(speed / 260, 0.7, 1.8)
      this.runCycleMs += deltaMs * cycleMul
    }

    const runPose: OpponentPose = Math.floor(this.runCycleMs / 130) % 2 === 0 ? 'run_a' : 'run_b'
    const nextPose: OpponentPose = this.hitPoseRemainingMs > 0 ? 'hit' : moving ? runPose : 'idle'
    if (nextPose !== this.currentPose) {
      this.currentPose = nextPose
      this.setTexture(this.resolveTextureKey(nextPose))
    }

    const body = this.body as Phaser.Physics.Arcade.Body | null
    const velocityX = body ? body.velocity.x : direction.x
    if (nextPose === 'hit') {
      this.setAngle(5.5 + Phaser.Math.Clamp(velocityX / 70, -2.5, 2.5))
      this.setScale(1.03, 0.97)
      return
    }

    if (moving) {
      const runOsc = Math.sin(this.runCycleMs * 0.042 + 0.8)
      const lean = Phaser.Math.Clamp(velocityX / 46, -7.2, 7.2)
      this.setAngle((this.injuredModeEnabled ? 2.1 : 0.8) * runOsc + lean * 0.56)
      this.setScale(1, 1)
      return
    }

    this.setScale(1, 1)
    this.setAngle(this.injuredModeEnabled ? 1.2 : 0)
  }

  private resolveTextureKey(pose: OpponentPose): string {
    const baseKey = this.injuredModeEnabled ? 'opponent_achilles' : 'opponent'
    if (pose === 'idle') {
      return baseKey
    }
    return `${baseKey}_${pose}`
  }
}
