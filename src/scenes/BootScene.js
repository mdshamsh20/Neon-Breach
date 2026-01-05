import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    create() {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;

        const text = this.add.text(width / 2, height / 2, 'NEON BREACH', {
            fontSize: '64px',
            fontFamily: 'monospace',
            fontStyle: 'bold',
            color: '#00ffff'
        }).setOrigin(0.5).setAlpha(0).setScale(0.5);

        // Glitch effect text (shadow)
        const glitchText = this.add.text(width / 2, height / 2, 'NEON BREACH', {
            fontSize: '64px',
            fontFamily: 'monospace',
            fontStyle: 'bold',
            color: '#ff00ff'
        }).setOrigin(0.5).setAlpha(0).setScale(0.5);
        glitchText.setBlendMode(Phaser.BlendModes.ADD);

        // Animation Sequence
        this.tweens.chain({
            targets: [text, glitchText],
            tweens: [
                {
                    alpha: 1,
                    scale: 1,
                    duration: 1000,
                    ease: 'Power2'
                },
                {
                    // Glitch shake
                    x: { from: width / 2, to: width / 2 + 5 },
                    duration: 50,
                    yoyo: true,
                    repeat: 10
                },
                {
                    alpha: 0,
                    duration: 500,
                    delay: 1000,
                    onComplete: () => {
                        this.scene.start('MenuScene');
                    }
                }
            ]
        });

        // Independent random twitch for glitch text
        this.time.addEvent({
            delay: 100,
            loop: true,
            callback: () => {
                glitchText.setPosition(
                    width / 2 + Phaser.Math.Between(-2, 2),
                    height / 2 + Phaser.Math.Between(-2, 2)
                );
                glitchText.setAlpha(text.alpha * (Math.random() < 0.5 ? 0 : 0.8));
            }
        });
    }
}
