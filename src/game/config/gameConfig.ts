import Phaser from 'phaser'

export const courtPalette = {
  pageBackground: 0x07133a,
  arenaDark: 0x050e2b,
  arenaMid: 0x0f2a72,
  arenaGlow: 0x173f9d,
  boardText: 0xb9d7ff,
  brandText: 0xdbe8ff,
  courtOuter: 0x74b8ff,
  courtInner: 0x4f74cc,
  line: 0xf3f7ff,
  netPost: 0x1b2a52,
  net: 0xe6eefc,
  playerFill: 0xffcf66,
  playerOutline: 0x213057,
  playerShadow: 0x1a2238,
  aimGuide: 0xe8f0ff,
  aimReticle: 0xffcf66,
  hitActive: 0xe3684f,
  ballFill: 0xf9e27d,
  ballOutline: 0x21355a,
  ballShadow: 0x13203a,
  scorePanelBg: 0x061232,
  scorePanelBorder: 0x2e4f9c,
  scoreRowNeutral: 0x0b1f4f,
  scoreRowServing: 0x143a7e,
  scoreSetCell: 0x0f2f66,
  scorePointsCell: 0x1c6f83,
  scoreNameText: '#edf4ff',
  scoreValueText: '#f4fbff',
  scoreHeaderText: '#9fc4ff',
  scoreServeDot: 0x34e7d8,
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
