import Phaser from 'phaser';

export class MenuScene extends Phaser.Scene {
    constructor() {
        super('MenuScene');
    }

    create() {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;

        // Background
        this.add.rectangle(0, 0, width, height, 0x050510).setOrigin(0);

        // Title
        this.add.text(width / 2, 150, 'NEON BREACH', {
            fontSize: '48px',
            fontFamily: 'monospace',
            fontStyle: 'bold',
            color: '#ffffff'
        }).setOrigin(0.5);

        // Difficulty Settings
        this.difficulty = 'MEDIUM'; // Default
        this.difficultyButtons = [];

        const difficulties = ['EASY', 'MEDIUM', 'HARD'];
        let startY = 250;

        this.add.text(width / 2, startY, 'SELECT DIFFICULTY', { fontSize: '20px', color: '#aaaaaa' }).setOrigin(0.5);
        startY += 40;

        difficulties.forEach((diff, index) => {
            const btn = this.createButton(width / 2 + (index - 1) * 150, startY, diff, () => {
                this.setDifficulty(diff);
            });
            this.difficultyButtons.push({ btn, diff });
        });

        this.updateDifficultyVisuals();

        // Main Actions
        startY += 100;

        // New Game
        this.createButton(width / 2, startY, 'NEW GAME', () => {
            this.startGame(false);
        }, '#00ff00');

        // Last Game (Check save)
        const hasSave = localStorage.getItem('neon-breach-save');
        const lastGameBtn = this.createButton(width / 2, startY + 80, 'CONTINUE LAST GAME', () => {
            if (hasSave) this.startGame(true);
        }, hasSave ? '#ffff00' : '#444444');

        if (!hasSave) {
            lastGameBtn.disableInteractive();
        }
    }

    createButton(x, y, text, callback, color = '#ffffff') {
        const btnText = this.add.text(x, y, text, {
            fontSize: '28px',
            fontFamily: 'monospace',
            backgroundColor: '#222222',
            padding: { x: 20, y: 10 },
            color: color
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        btnText.on('pointerover', () => btnText.setStyle({ fill: '#000000', backgroundColor: color }));
        btnText.on('pointerout', () => btnText.setStyle({ fill: color, backgroundColor: '#222222' }));
        btnText.on('pointerup', callback); // Use pointerup for standard click feel

        return btnText;
    }

    setDifficulty(diff) {
        this.difficulty = diff;
        this.updateDifficultyVisuals();
    }

    updateDifficultyVisuals() {
        this.difficultyButtons.forEach(item => {
            if (item.diff === this.difficulty) {
                item.btn.setStyle({ backgroundColor: '#4444aa', color: '#ffffff' });
            } else {
                item.btn.setStyle({ backgroundColor: '#222222', color: '#ffffff' });
            }
        });
    }

    startGame(loadSave) {
        this.scene.start('GameScene', {
            difficulty: this.difficulty,
            loadSave: loadSave
        });
    }
}
