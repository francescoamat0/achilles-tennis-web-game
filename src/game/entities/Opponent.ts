import Phaser from 'phaser'

export class Opponent extends Phaser.Physics.Arcade.Sprite {
  private movementBounds: Phaser.Geom.Rectangle | null = null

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
  ): void {
    const direction = new Phaser.Math.Vector2(target.x - this.x, target.y - this.y)
    const distance = direction.length()

    if (distance <= snapDistance) {
      this.setPosition(target.x, target.y)
      this.stopMovement()
      this.applyMovementBounds()
      return
    }

    if (distance <= arriveDistance) {
      this.stopMovement()
      return
    }

    direction.scale(1 / distance).scale(speed)
    this.setVelocity(direction.x, direction.y)
    this.applyMovementBounds()
  }

  public stopMovement(): void {
    this.setVelocity(0, 0)
  }

  public setMovementBounds(bounds: Phaser.Geom.Rectangle): void {
    this.movementBounds = bounds
    this.applyMovementBounds()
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
}
