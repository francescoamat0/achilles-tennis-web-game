import Phaser from 'phaser'
import { gameConfig } from './config/gameConfig'
import { BootScene } from './scenes/BootScene'
import { CourtScene } from './scenes/CourtScene'
import { MenuScene } from './scenes/MenuScene'

export function createGame(): Phaser.Game {
  return new Phaser.Game({
    ...gameConfig,
    scene: [BootScene, MenuScene, CourtScene],
  })
}
