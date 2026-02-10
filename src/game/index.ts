import Phaser from 'phaser'
import { gameConfig } from './config/gameConfig'
import { CourtScene } from './scenes/CourtScene'

export function createGame(): Phaser.Game {
  return new Phaser.Game({
    ...gameConfig,
    scene: [CourtScene],
  })
}
