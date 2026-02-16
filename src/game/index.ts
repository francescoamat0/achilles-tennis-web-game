import Phaser from 'phaser'
import { gameConfig } from './config/gameConfig'
import { CourtScene } from './scenes/CourtScene'
import { MenuScene } from './scenes/MenuScene'

export function createGame(): Phaser.Game {
  return new Phaser.Game({
    ...gameConfig,
    scene: [MenuScene, CourtScene],
  })
}
