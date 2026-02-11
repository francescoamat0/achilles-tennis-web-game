import Phaser from 'phaser'

export const courtPalette = {
  pageBackground: 0xe4efe7,
  courtOuter: 0x9dc6ae,
  courtInner: 0x5f9f8a,
  line: 0xf7f6f2,
  netPost: 0x2c4a43,
  net: 0xf1f4f2,
  playerFill: 0xffcf66,
  playerOutline: 0x24453f,
  playerShadow: 0x2f3b38,
  aimGuide: 0xf3f7f4,
  aimReticle: 0xffcf66,
  hitActive: 0xe3684f,
  ballFill: 0xf9e27d,
  ballOutline: 0x35524b,
  ballShadow: 0x1a2b26,
  debugPanel: 'rgba(15, 27, 24, 0.82)',
  debugText: '#e8f8ee',
} as const

export const courtDimensions = {
  width: 980,
  height: 560,
  singlesWidth: 430,
  serviceLineOffset: 130,
  lineWidth: 4,
  centerMarkLength: 16,
} as const

export const playerTuning = {
  speed: 280,
  radius: 14,
  boundsPadding: 24,
  netClearance: 18,
} as const

const worldWidth = 1280
const worldHeight = 720

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: worldWidth,
  height: worldHeight,
  backgroundColor: Phaser.Display.Color.IntegerToColor(courtPalette.pageBackground).rgba,
  antialias: true,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
}

export const worldBounds = {
  width: worldWidth,
  height: worldHeight,
} as const
