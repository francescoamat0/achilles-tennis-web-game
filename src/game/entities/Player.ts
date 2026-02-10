import Phaser from 'phaser'
import { playerTuning } from '../config/gameConfig'

export class Player extends Phaser.Physics.Arcade.Sprite {
  private readonly keys: {
    W: Phaser.Input.Keyboard.Key
    A: Phaser.Input.Keyboard.Key
    S: Phaser.Input.Keyboard.Key
    D: Phaser.Input.Keyboard.Key
  }

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player')

    scene.add.existing(this)
    scene.physics.add.existing(this)

    this.setCollideWorldBounds(true)

    const keyboard = scene.input.keyboard
    if (!keyboard) {
      throw new Error('Keyboard input is unavailable.')
    }

    this.keys = keyboard.addKeys('W,A,S,D') as {
      W: Phaser.Input.Keyboard.Key
      A: Phaser.Input.Keyboard.Key
      S: Phaser.Input.Keyboard.Key
      D: Phaser.Input.Keyboard.Key
    }
  }

  public update(): void {
    const direction = new Phaser.Math.Vector2(0, 0)

    if (this.keys.W.isDown) direction.y -= 1
    if (this.keys.S.isDown) direction.y += 1
    if (this.keys.A.isDown) direction.x -= 1
    if (this.keys.D.isDown) direction.x += 1

    if (direction.lengthSq() > 0) {
      direction.normalize().scale(playerTuning.speed)
    }

    this.setVelocity(direction.x, direction.y)
  }
}
