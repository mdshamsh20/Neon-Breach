import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';

const config = {
  type: Phaser.WEBGL,
  width: 1280,
  height: 720,
  parent: 'app',
  pixelArt: true, // Pixel-perfect as per PRD
  physics: {
    default: 'matter',
    matter: {
      gravity: { y: 1 },
      debug: false // Disabled for production performance
    }
  },
  scene: [BootScene, MenuScene, GameScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
};

new Phaser.Game(config);
