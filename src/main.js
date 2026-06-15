import Phaser from 'phaser';
import { GAME } from './config.js';
import { GameScene } from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME.WIDTH,
  height: GAME.HEIGHT,
  backgroundColor: GAME.BG_COLOR,
  // pixelArt keeps the character sprites crisp when scaled up.
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 }, // per-body gravity is set on the player
      // debug: true, // flip on to see hitboxes while tuning
    },
  },
  scene: [GameScene],
};

// Exposed on window so it's easy to poke at from the console while tuning.
window.game = new Phaser.Game(config);
