import Phaser from 'phaser'
import { cc0AssetRegistry } from '../assets/cc0AssetRegistry'
import { loadPersistedMatchOptions } from '../persistence/matchOptionsStorage'

export class BootScene extends Phaser.Scene {
  private failedAssetKeys: string[] = []

  constructor() {
    super('BootScene')
  }

  public preload(): void {
    this.failedAssetKeys = []
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.handleLoadError, this)

    for (const asset of cc0AssetRegistry) {
      if (asset.kind === 'audio') {
        this.load.audio(asset.key, asset.path)
      } else if (asset.kind === 'image') {
        this.load.image(asset.key, asset.path)
      }
    }
  }

  public create(): void {
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.handleLoadError, this)

    if (this.failedAssetKeys.length > 0) {
      const uniqueKeys = [...new Set(this.failedAssetKeys)]
      console.warn(
        `[BootScene] Failed to preload ${uniqueKeys.length} CC0 asset(s); legacy runtime fallback remains active.`,
        uniqueKeys,
      )
    }

    const options = loadPersistedMatchOptions()
    this.scene.start('MenuScene', { options })
  }

  private handleLoadError(file: Phaser.Loader.File): void {
    this.failedAssetKeys.push(String(file.key))
  }
}
