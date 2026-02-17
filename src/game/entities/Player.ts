import Phaser from 'phaser'
import { playerTuning } from '../config/gameConfig'
import { controlsTuning } from '../config/controlsConfig'
import { shotPowerTuning, type ShotType } from '../config/shotConfig'

type PlayerPose = 'idle' | 'run_a' | 'run_b' | 'hit'

export class Player extends Phaser.Physics.Arcade.Sprite {
  private readonly aimDirection = new Phaser.Math.Vector2(0, -1)
  private readonly movementIntent = new Phaser.Math.Vector2()
  private hitDurationRemainingMs = 0
  private hitCooldownRemainingMs = 0
  private hitTriggeredThisFrame = false
  private lastHitPowerMultiplier: number = shotPowerTuning.default
  private movementBounds: Phaser.Geom.Rectangle | null = null
  private selectedShotType: ShotType = 'flat'
  private movementSpeedMultiplier = 1
  private hitCooldownMultiplier = 1
  private injuredModeEnabled = false
  private shotPowerMultiplier: number = shotPowerTuning.default
  private charging = false
  private chargeRatio = 0
  private runCycleMs = 0
  private currentPose: PlayerPose = 'idle'

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player')

    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setCollideWorldBounds(true)
  }

  public update(deltaMs: number): void {
    const direction = this.movementIntent.clone()
    if (direction.lengthSq() > 1) {
      direction.normalize()
    }
    direction.scale(playerTuning.speed * this.movementSpeedMultiplier)
    this.setVelocity(direction.x, direction.y)
    this.updateAnimationPose(direction, deltaMs)

    this.hitDurationRemainingMs = Math.max(0, this.hitDurationRemainingMs - deltaMs)
    this.hitCooldownRemainingMs = Math.max(0, this.hitCooldownRemainingMs - deltaMs)
    this.applyMovementBounds()
  }

  public setMoveIntent(direction: Phaser.Math.Vector2): void {
    this.movementIntent.copy(direction)
  }

  public setAimDirection(direction: Phaser.Math.Vector2 | null): void {
    if (!direction || direction.lengthSq() <= 0) {
      return
    }

    this.aimDirection.copy(direction).normalize()
  }

  public getAimDirection(): Phaser.Math.Vector2 {
    return this.aimDirection.clone()
  }

  public getAimAngleDegrees(): number {
    return Phaser.Math.RadToDeg(this.aimDirection.angle())
  }

  public isHitting(): boolean {
    return this.hitDurationRemainingMs > 0
  }

  public wasHitTriggeredThisFrame(): boolean {
    return this.hitTriggeredThisFrame
  }

  public clearFrameFlags(): void {
    this.hitTriggeredThisFrame = false
  }

  public getHitCooldownRemainingMs(): number {
    return this.hitCooldownRemainingMs
  }

  public setMovementBounds(bounds: Phaser.Geom.Rectangle): void {
    this.movementBounds = bounds
    this.applyMovementBounds()
  }

  public setMovementSpeedMultiplier(multiplier: number): void {
    this.movementSpeedMultiplier = Phaser.Math.Clamp(multiplier, 0.75, 1.2)
  }

  public setHitCooldownMultiplier(multiplier: number): void {
    this.hitCooldownMultiplier = Phaser.Math.Clamp(multiplier, 0.8, 1.3)
  }

  public setInjuredMode(enabled: boolean): void {
    this.injuredModeEnabled = enabled
    this.setTexture(this.resolveTextureKey(this.currentPose))
    this.setAngle(enabled ? -1.2 : 0)
  }

  public getSelectedShotType(): ShotType {
    return this.selectedShotType
  }

  public setSelectedShotType(shotType: ShotType): void {
    this.selectedShotType = shotType
  }

  public getShotPowerMultiplier(): number {
    return this.shotPowerMultiplier
  }

  public setShotPowerMultiplier(multiplier: number): void {
    this.shotPowerMultiplier = Phaser.Math.Clamp(multiplier, shotPowerTuning.min, shotPowerTuning.max)
  }

  public getLastHitPowerMultiplier(): number {
    return this.lastHitPowerMultiplier
  }

  public setChargeState(charging: boolean, ratio: number): void {
    this.charging = charging
    this.chargeRatio = Phaser.Math.Clamp(ratio, 0, 1)
  }

  public getChargeRatio(): number {
    return this.charging ? this.chargeRatio : 0
  }

  public triggerTapHit(): boolean {
    if (this.hitCooldownRemainingMs > 0) {
      return false
    }

    this.triggerHit(this.shotPowerMultiplier)
    return true
  }

  public triggerChargeReleaseHit(chargeRatio: number): boolean {
    if (this.hitCooldownRemainingMs > 0) {
      this.charging = false
      this.chargeRatio = 0
      return false
    }

    const holdPower = Phaser.Math.Linear(
      shotPowerTuning.holdMinMultiplier,
      shotPowerTuning.holdMaxMultiplier,
      Phaser.Math.Clamp(chargeRatio, 0, 1),
    )
    const combinedPower = Phaser.Math.Clamp(
      this.shotPowerMultiplier * holdPower,
      shotPowerTuning.min * shotPowerTuning.holdMinMultiplier,
      shotPowerTuning.max * shotPowerTuning.holdMaxMultiplier,
    )

    this.charging = false
    this.chargeRatio = 0
    this.triggerHit(combinedPower)
    return true
  }

  private triggerHit(powerMultiplier: number): void {
    this.lastHitPowerMultiplier = powerMultiplier
    this.hitTriggeredThisFrame = true
    this.hitDurationRemainingMs = controlsTuning.hitDurationMs
    this.hitCooldownRemainingMs = controlsTuning.hitCooldownMs * this.hitCooldownMultiplier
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
    const speed = direction.length()
    const moving = speed > 6
    if (moving) {
      const cycleMul = Phaser.Math.Clamp(speed / playerTuning.speed, 0.7, 1.8)
      this.runCycleMs += deltaMs * cycleMul
    }

    const runPose: PlayerPose = Math.floor(this.runCycleMs / 125) % 2 === 0 ? 'run_a' : 'run_b'
    const nextPose: PlayerPose = this.hitDurationRemainingMs > 0 ? 'hit' : moving ? runPose : 'idle'
    if (nextPose !== this.currentPose) {
      this.currentPose = nextPose
      this.setTexture(this.resolveTextureKey(nextPose))
    }

    const body = this.body as Phaser.Physics.Arcade.Body | null
    const velocityX = body ? body.velocity.x : direction.x
    if (nextPose === 'hit') {
      this.setAngle(-5.2 + Phaser.Math.Clamp(velocityX / 70, -2.5, 2.5))
      this.setScale(1.04, 0.96)
      return
    }

    if (moving) {
      const runOsc = Math.sin(this.runCycleMs * 0.045)
      const lean = Phaser.Math.Clamp(velocityX / 48, -7.5, 7.5)
      this.setAngle((this.injuredModeEnabled ? -2.3 : -0.8) * runOsc + lean * 0.58)
      this.setScale(1, 1)
      return
    }

    this.setScale(1, 1)
    this.setAngle(this.injuredModeEnabled ? -1.2 : 0)
  }

  private resolveTextureKey(pose: PlayerPose): string {
    const baseKey = this.injuredModeEnabled ? 'player_achilles' : 'player'
    if (pose === 'idle') {
      return baseKey
    }
    return `${baseKey}_${pose}`
  }
}
