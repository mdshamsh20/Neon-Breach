import Phaser from 'phaser';
import { createWorld, addEntity, removeEntity, addComponent, removeComponent, pipe, defineQuery } from 'bitecs';
import { Position, Velocity, Player, Input, Renderable, Projectile, Lifetime, Enemy, EnemyType, Health, PlayerState, Level } from '../components/components';

export class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
        this.eidToSprite = new Map();
        this.hitStop = 0;
        this.debugText = null;
        this.MAP_WIDTH = 5000;
        this.MAP_HEIGHT = 1200;
        this.TILE_SIZE = 64;
    }

    debugLog(msg) {
        if (this.debugText) {
            this.debugText.setText(this.debugText.text + '\n' + msg);
            console.log(msg);
        } else {
            console.log('Pre-debug: ' + msg);
        }
    }

    preload() {
        let graphics = this.make.graphics({ x: 0, y: 0, add: false });

        // Player
        graphics.fillStyle(0x00ffff, 1);
        graphics.fillRect(0, 0, 32, 32);
        graphics.generateTexture('player', 32, 32);

        // Projectile
        graphics.clear();
        graphics.fillStyle(0xff00ff, 1);
        graphics.fillCircle(8, 8, 8);
        graphics.generateTexture('projectile', 16, 16);

        // Reticle
        graphics.clear();
        graphics.lineStyle(2, 0xffffff, 1);
        graphics.strokeCircle(16, 16, 16);
        graphics.generateTexture('reticle', 32, 32);

        // Background Grid
        graphics.clear();
        graphics.lineStyle(2, 0x333333, 1);
        graphics.strokeRect(0, 0, 64, 64);
        graphics.generateTexture('grid', 64, 64);

        graphics.fillStyle(0xff0000, 1);
        graphics.fillRect(0, 0, 32, 32);
        graphics.generateTexture('enemy', 32, 32);

        // Gun
        graphics.clear();
        graphics.fillStyle(0xcccccc, 1);
        graphics.fillRect(0, -4, 24, 8); // Long barrel
        graphics.generateTexture('gun', 24, 8);

        // Particles
        graphics.clear();
        graphics.fillStyle(0x00ffff, 1);
        graphics.fillCircle(4, 4, 4);
        graphics.generateTexture('particle', 8, 8);
    }

    init(data) {
        this.difficulty = data.difficulty || 'MEDIUM';
        this.loadSave = data.loadSave || false;
        this.currentLevel = data.level || 1;
    }

    create() {
        this.debugText = this.add.text(10, 10, 'Init...', { font: '16px Courier', fill: '#00ff00', backgroundColor: '#000000' });
        this.debugText.setDepth(1000);
        this.debugText.setScrollFactor(0);

        try {
            this.debugLog('Starting create... Lvl: ' + this.currentLevel);
            this.world = createWorld();
            this.debugLog('World created');

            // Background
            this.bg1 = this.add.tileSprite(0, 0, this.MAP_WIDTH, this.MAP_HEIGHT, 'grid').setOrigin(0).setScrollFactor(0.2).setAlpha(0.3).setTint(0x0000ff);
            this.bg2 = this.add.tileSprite(0, 0, this.MAP_WIDTH, this.MAP_HEIGHT, 'grid').setOrigin(0).setScrollFactor(0.5).setAlpha(0.2).setTint(0x00ffff);

            // Premium HUD Container
            this.hudContainer = this.add.container(0, 0).setScrollFactor(0);

            // Health Bar Background
            const hbBg = this.add.graphics();
            hbBg.fillStyle(0x000000, 0.5);
            hbBg.fillRoundedRect(20, 20, 200, 20, 10);
            hbBg.lineStyle(2, 0x00ffff, 1);
            hbBg.strokeRoundedRect(20, 20, 200, 20, 10);
            this.hudContainer.add(hbBg);

            this.healthBar = this.add.graphics();
            this.hudContainer.add(this.healthBar);
            this.updateHealthBar(100);

            // Kill counter with icon
            const skullG = this.add.graphics();
            skullG.fillStyle(0xffffff, 1);
            skullG.fillCircle(30, 65, 8); // Head
            skullG.fillRect(25, 65, 10, 10); // Jaw
            this.hudContainer.add(skullG);

            this.killText = this.add.text(45, 55, '0', {
                fontSize: '24px',
                fontFamily: 'monospace',
                fill: '#ffffff',
                fontStyle: 'bold'
            });
            this.hudContainer.add(this.killText);

            // Weapon Level
            this.weaponText = this.add.text(20, 85, 'WEAPON: SINGLE', {
                fontSize: '18px',
                fontFamily: 'monospace',
                fill: '#00ffff'
            });
            this.hudContainer.add(this.weaponText);

            this.levelText = this.add.text(this.cameras.main.width - 20, 20, `STAGE ${this.currentLevel}`, {
                fontSize: '32px',
                fontFamily: 'monospace',
                fill: '#00ffff',
                fontStyle: 'bold'
            }).setOrigin(1, 0);
            this.hudContainer.add(this.levelText);

            this.fpsText = this.add.text(this.cameras.main.width - 20, 60, 'FPS: 60', {
                fontSize: '16px',
                fontFamily: 'monospace',
                fill: '#00ff00'
            }).setOrigin(1, 0);
            this.hudContainer.add(this.fpsText);

            // ECS Queries
            this.projectileQuery = defineQuery([Projectile, Lifetime]);
            this.enemyQuery = defineQuery([Enemy, Position, Velocity, Health]);
            this.debugLog('Queries defined');

            // Collision Handling
            this.matter.world.on('collisionstart', (event) => {
                event.pairs.forEach(pair => {
                    try {
                        const bodyA = pair.bodyA;
                        const bodyB = pair.bodyB;
                        const spriteA = bodyA?.gameObject;
                        const spriteB = bodyB?.gameObject;

                        // Skip if either sprite is null or destroyed
                        if (!spriteA || !spriteB || !spriteA.active || !spriteB.active) {
                            return;
                        }

                        const typeA = spriteA.getData('type');
                        const typeB = spriteB.getData('type');

                        // Check for Projectile hits Enemy
                        if (typeA === 'projectile' && typeB === 'enemy') {
                            this.handleHit(spriteA, spriteB);
                        } else if (typeB === 'projectile' && typeA === 'enemy') {
                            this.handleHit(spriteB, spriteA);
                        }

                        // Check for Enemy hitting Player
                        if (typeA === 'enemy' && typeB === 'player') {
                            this.playerHit(10);
                        } else if (typeB === 'enemy' && typeA === 'player') {
                            this.playerHit(10);
                        }

                        // Check for Enemy Projectile hitting Player
                        if (typeA === 'enemy_projectile' && typeB === 'player') {
                            this.playerHit(5);
                            if (spriteA.active) spriteA.destroy();
                        } else if (typeB === 'enemy_projectile' && typeA === 'player') {
                            this.playerHit(5);
                            if (spriteB.active) spriteB.destroy();
                        }
                    } catch (e) {
                        // Silently ignore collision errors for destroyed objects
                    }
                });
            });

            // Create Player
            this.pid = addEntity(this.world);
            addComponent(this.world, Position, this.pid);
            addComponent(this.world, Velocity, this.pid);
            addComponent(this.world, Player, this.pid);
            addComponent(this.world, Input, this.pid);
            addComponent(this.world, Renderable, this.pid);
            addComponent(this.world, PlayerState, this.pid);

            // Default stats
            let kills = 0;
            let weaponLevel = 1;

            // Load logic
            if (this.loadSave) {
                const save = localStorage.getItem('neon-breach-save');
                if (save) {
                    const parsed = JSON.parse(save);
                    kills = parsed.kills || 0;
                    weaponLevel = parsed.weaponLevel || 1;
                    this.debugLog('Loaded Save: K=' + kills + ' WL=' + weaponLevel);
                }
            }

            PlayerState.kills[this.pid] = kills;
            PlayerState.weaponLevel[this.pid] = weaponLevel;

            // Player Health
            addComponent(this.world, Health, this.pid);
            Health.max[this.pid] = 100;
            Health.current[this.pid] = 100;

            this.debugLog('Player entity created');

            Position.x[this.pid] = 400;
            Position.y[this.pid] = 300;

            const playerSprite = this.matter.add.sprite(400, 300, 'player');
            playerSprite.setFrictionAir(0.2);
            playerSprite.setFixedRotation();
            playerSprite.setData('type', 'player');
            this.eidToSprite.set(this.pid, playerSprite);
            this.debugLog('Player sprite created');

            // Inputs
            this.cursors = this.input.keyboard.createCursorKeys();
            // CORRECTION: Map keys explicitly so we can destructure { up, down, left, right }
            this.wasd = this.input.keyboard.addKeys({
                up: Phaser.Input.Keyboard.KeyCodes.W,
                down: Phaser.Input.Keyboard.KeyCodes.S,
                left: Phaser.Input.Keyboard.KeyCodes.A,
                right: Phaser.Input.Keyboard.KeyCodes.D
            });

            this.input.setDefaultCursor('none');
            this.reticle = this.add.image(0, 0, 'reticle');
            this.reticle.setDepth(100);

            this.gunSprite = this.add.sprite(400, 300, 'gun');
            this.gunSprite.setDepth(10); // Above player
            this.gunSprite.setOrigin(0, 0.5); // Pivot at the back

            // Tutorial Text
            this.add.text(640, 680, 'WASD to Move | Mouse to Aim | CLICK to Shoot', {
                fontSize: '20px',
                fontFamily: 'monospace',
                fill: '#ffffff'
            }).setOrigin(0.5).setScrollFactor(0);

            // Systems Pipeline
            this.pipeline = pipe(
                this.inputSystem.bind(this),
                this.movementSystem.bind(this),
                this.shootingSystem.bind(this),
                this.projectileSystem.bind(this),
                this.enemySystem.bind(this)
            );
            this.debugLog('Pipeline created');

            // Spawn Enemies
            let spawnDelay = 2000;
            if (this.difficulty === 'EASY') spawnDelay = 2500;
            if (this.difficulty === 'HARD') spawnDelay = 1500;

            this.time.addEvent({ delay: spawnDelay, callback: this.spawnEnemy, callbackScope: this, loop: true });

            // Simplified Particles (Minimal Configuration)
            this.playerEmitter = this.add.particles(0, 0, 'particle', {
                speed: 30,
                scale: { start: 0.3, end: 0 },
                alpha: { start: 0.3, end: 0 },
                lifespan: 200,
                blendMode: 'ADD',
                follow: playerSprite,
                quantity: 1
            });

            // Projectile emitter disabled to prevent lag
            // Particles will only come from player trail

            // Generate Map
            this.createMap();
            this.debugLog('Map created');

            this.cameras.main.startFollow(playerSprite, true, 0.1, 0.1);
            this.cameras.main.setBackgroundColor('#0a0a12');
            this.debugLog('Setup complete');

            // Hide debug text after successful load
            this.time.delayedCall(2000, () => {
                this.tweens.add({
                    targets: this.debugText,
                    alpha: 0,
                    duration: 500
                });
            });
        } catch (e) {
            console.error(e);
            this.debugLog('ERROR: ' + e.message);
            alert('Error in create: ' + e.message);
        }
    }

    update(t, dt) {
        if (!this.world || this.isGameOver) return;

        if (this.hitStop > 0) {
            this.hitStop -= dt;
            return;
        }

        this.reticle.x = this.input.activePointer.worldX;
        this.reticle.y = this.input.activePointer.worldY;

        // Update Gun
        const playerSprite = this.eidToSprite.get(this.pid);
        if (playerSprite) {
            this.gunSprite.x = playerSprite.x;
            this.gunSprite.y = playerSprite.y;
            this.gunSprite.rotation = Phaser.Math.Angle.Between(
                playerSprite.x, playerSprite.y,
                this.reticle.x, this.reticle.y
            );
        }

        // Check Goal Reach
        if (playerSprite && Phaser.Geom.Rectangle.Contains(this.goalZone, playerSprite.x, playerSprite.y)) {
            this.nextLevel();
        }

        this.pipeline(this.world);

        // Update HUD
        this.updateHUD();
    }

    updateHealthBar(pct) {
        this.healthBar.clear();
        this.healthBar.fillStyle(0x00ffff, 0.8);
        const w = 196 * (Phaser.Math.Clamp(pct, 0, 100) / 100);
        if (w > 0) {
            this.healthBar.fillRoundedRect(22, 22, w, 16, 8);
        }
    }

    updateHUD() {
        if (!this.pid || this.isGameOver) return;
        const kills = PlayerState.kills[this.pid] || 0;
        const weaponLvl = PlayerState.weaponLevel[this.pid] || 1;
        const hp = Health.current[this.pid];
        const maxHp = Health.max[this.pid] || 100;

        this.killText.setText(kills.toString());
        this.updateHealthBar((hp / maxHp) * 100);

        let wType = 'SINGLE';
        if (weaponLvl === 2) wType = 'RAPID';
        if (weaponLvl >= 3) wType = 'SPREAD';
        this.weaponText.setText(`WEAPON: ${wType}`);

        if (this.fpsText) {
            this.fpsText.setText(`FPS: ${Math.round(this.game.loop.actualFps)}`);
        }
    }

    playerHit(damage) {
        if (!this.pid || this.isGameOver) return;

        Health.current[this.pid] -= damage;
        this.cameras.main.shake(100, 0.01);

        // Flash player
        const sprite = this.eidToSprite.get(this.pid);
        if (sprite) {
            sprite.setTint(0xff0000);
            this.time.delayedCall(100, () => sprite.clearTint());
        }

        if (Health.current[this.pid] <= 0) {
            this.gameOver();
        }
    }

    gameOver() {
        this.isGameOver = true;
        this.debugLog('GAME OVER');

        const txt = this.add.text(this.cameras.main.width / 2, this.cameras.main.height / 2, 'GAME OVER\nClick to Restart', {
            fontSize: '64px',
            fill: '#ff0000',
            align: 'center',
            fontStyle: 'bold',
            fontFamily: 'monospace'
        }).setOrigin(0.5).setScrollFactor(0);

        this.input.once('pointerdown', () => {
            this.isGameOver = false;
            this.scene.restart({ difficulty: this.difficulty, level: 1 });
        });
    }

    nextLevel() {
        this.currentLevel++;
        this.debugLog('Transitioning to Stage ' + this.currentLevel);

        // Save state before restart
        const saveData = {
            kills: PlayerState.kills[this.pid] || 0,
            weaponLevel: PlayerState.weaponLevel[this.pid] || 1,
            difficulty: this.difficulty,
            level: this.currentLevel
        };
        localStorage.setItem('neon-breach-save', JSON.stringify(saveData));

        // Use scene.restart to cleanly reset everything
        this.scene.restart({ difficulty: this.difficulty, level: this.currentLevel });
    }

    inputSystem(world) {
        const { up, down, left, right } = this.wasd;
        const cursors = this.cursors;
        const pointer = this.input.activePointer;

        Input.up[this.pid] = (up.isDown || cursors.up.isDown) ? 1 : 0;
        Input.down[this.pid] = (down.isDown || cursors.down.isDown) ? 1 : 0;
        Input.left[this.pid] = (left.isDown || cursors.left.isDown) ? 1 : 0;
        Input.right[this.pid] = (right.isDown || cursors.right.isDown) ? 1 : 0;
        Input.fire[this.pid] = (pointer.isDown) ? 1 : 0;
        Input.mouseX[this.pid] = pointer.worldX;
        Input.mouseY[this.pid] = pointer.worldY;

        return world;
    }

    movementSystem(world) {
        const sprite = this.eidToSprite.get(this.pid);
        if (!sprite) return world;

        const moveForce = 0.012;
        const maxSpeed = 8;
        const jumpForce = 8;

        if (Input.left[this.pid]) {
            sprite.applyForce({ x: -moveForce, y: 0 });
        }
        if (Input.right[this.pid]) {
            sprite.applyForce({ x: moveForce, y: 0 });
        }
        if (Input.up[this.pid]) { // Jetpack/Upward move
            sprite.setVelocityY(Math.max(sprite.body.velocity.y - 0.8, -maxSpeed));
        }
        if (Input.down[this.pid]) { // Downward move
            sprite.setVelocityY(Math.min(sprite.body.velocity.y + 0.8, maxSpeed));
        }

        // Limit h-speed (simple clamp)
        if (sprite.body.velocity.x > maxSpeed) sprite.setVelocityX(maxSpeed);
        if (sprite.body.velocity.x < -maxSpeed) sprite.setVelocityX(-maxSpeed);

        Position.x[this.pid] = sprite.x;
        Position.y[this.pid] = sprite.y;

        return world;
    }

    shootingSystem(world) {
        if (Input.fire[this.pid]) {
            const now = this.time.now;
            const level = PlayerState.weaponLevel[this.pid];

            let fireRate = 150; // default
            if (level >= 2) fireRate = 120; // Faster (Safe limit)
            if (level >= 3) fireRate = 100; // Fastest (Safe limit)

            // Cap the number of projectiles to prevent lag
            const currentProjectiles = this.projectileQuery(world);
            const maxProjectiles = 100; // Limit total projectiles

            if (currentProjectiles.length < maxProjectiles && (!this.lastFired || now - this.lastFired > fireRate)) {
                this.lastFired = now;
                try {
                    this.fireProjectile(level);
                } catch (e) {
                    console.error('Error firing:', e);
                }
            }
        }
        return world;
    }

    fireProjectile(level) {
        const sourceX = Position.x[this.pid];
        const sourceY = Position.y[this.pid];
        const targetX = Input.mouseX[this.pid];
        const targetY = Input.mouseY[this.pid];
        const angle = Phaser.Math.Angle.Between(sourceX, sourceY, targetX, targetY);
        const speed = 25;

        // Helper to spawn one bullet
        const spawnBullet = (offsetAngle = 0) => {
            const eid = addEntity(this.world);
            addComponent(this.world, Position, eid);
            addComponent(this.world, Velocity, eid);
            addComponent(this.world, Projectile, eid);
            addComponent(this.world, Lifetime, eid);

            const finalAngle = angle + Phaser.Math.DegToRad(offsetAngle);
            const vx = Math.cos(finalAngle) * speed;
            const vy = Math.sin(finalAngle) * speed;

            Velocity.x[eid] = vx;
            Velocity.y[eid] = vy;
            Lifetime.remaining[eid] = 2000;

            const projectile = this.matter.add.sprite(sourceX, sourceY, 'projectile');
            projectile.setVelocity(vx, vy);
            projectile.setFrictionAir(0);
            projectile.setIgnoreGravity(true);
            projectile.setDensity(0.01);
            projectile.setBounce(0.8);
            projectile.setData('eid', eid);
            projectile.setData('type', 'projectile');
            this.eidToSprite.set(eid, projectile);
        };

        spawnBullet(0);

        if (level >= 3) {
            spawnBullet(-10);
            spawnBullet(10);
        }

        // Camera shake disabled to prevent freeze
        // this.cameras.main.shake(30, 0.002);
    }

    projectileSystem(world) {
        const entities = this.projectileQuery(world);
        const dt = this.game.loop.delta;

        for (let i = 0; i < entities.length; i++) {
            const eid = entities[i];
            Lifetime.remaining[eid] -= dt;

            if (Lifetime.remaining[eid] <= 0) {
                // Destroy
                const sprite = this.eidToSprite.get(eid);
                if (sprite) {
                    sprite.destroy();
                    this.eidToSprite.delete(eid);
                }
                removeEntity(world, eid);
            }
        }
        return world;
    }

    enemySystem(world) {
        const entities = this.enemyQuery(world);
        const playerX = Position.x[this.pid];
        const playerY = Position.y[this.pid];
        const dt = this.game.loop.delta;

        if (playerX === undefined || playerY === undefined) return world;

        for (let i = 0; i < entities.length; i++) {
            const eid = entities[i];
            const sprite = this.eidToSprite.get(eid);
            if (!sprite) continue;

            const type = EnemyType.type[eid];
            const angle = Phaser.Math.Angle.Between(sprite.x, sprite.y, playerX, playerY);

            if (type === 0) { // Chaser
                const speed = 2 + (this.currentLevel * 0.2);
                sprite.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
            }
            else if (type === 1) { // Charger
                if (!sprite.chargeTimer) sprite.chargeTimer = 0;
                sprite.chargeTimer += dt;

                if (sprite.chargeTimer > 2000) { // Charge every 2s
                    const chargeSpeed = 8 + (this.currentLevel * 0.5);
                    sprite.setVelocity(Math.cos(angle) * chargeSpeed, Math.sin(angle) * chargeSpeed);
                    if (sprite.chargeTimer > 2500) sprite.chargeTimer = 0; // Reset after 0.5s burst
                } else {
                    sprite.setVelocity(sprite.body.velocity.x * 0.9, sprite.body.velocity.y * 0.9);
                }
            }
            else if (type === 2) { // Shooter
                const dist = Phaser.Math.Distance.Between(sprite.x, sprite.y, playerX, playerY);
                if (dist > 400) {
                    sprite.setVelocity(Math.cos(angle) * 1.5, Math.sin(angle) * 1.5);
                } else if (dist < 300) {
                    sprite.setVelocity(Math.cos(angle) * -1.5, Math.sin(angle) * -1.5);
                } else {
                    sprite.setVelocity(0, 0);
                }

                // Shoot logic
                if (!sprite.shootTimer) sprite.shootTimer = 0;
                sprite.shootTimer += dt;
                if (sprite.shootTimer > 1500 - (this.currentLevel * 50)) {
                    sprite.shootTimer = 0;
                    this.enemyShoot(sprite.x, sprite.y, angle);
                }
            }

            Position.x[eid] = sprite.x;
            Position.y[eid] = sprite.y;
        }
        return world;
    }

    enemyShoot(x, y, angle) {
        const speed = 10;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        const eid = addEntity(this.world);
        addComponent(this.world, Position, eid);
        addComponent(this.world, Velocity, eid);
        addComponent(this.world, Projectile, eid);
        addComponent(this.world, Lifetime, eid);

        Velocity.x[eid] = vx;
        Velocity.y[eid] = vy;
        Lifetime.remaining[eid] = 2000;

        const p = this.matter.add.sprite(x, y, 'projectile');
        p.setTint(0xff0000); // Red for enemy bullets
        p.setVelocity(vx, vy);
        p.setIgnoreGravity(true);
        p.setData('type', 'enemy_projectile');
        p.setData('eid', eid);
        this.eidToSprite.set(eid, p);
    }

    spawnEnemy() {
        if (!this.validSpawnPoints || this.validSpawnPoints.length === 0) return;

        // Only spawn enemies near the player to keep performance high in a long tunnel
        const playerX = Position.x[this.pid];
        const screenWidth = this.cameras.main.width;

        const candidatePoints = this.validSpawnPoints.filter(p =>
            p.x > playerX + 300 && p.x < playerX + screenWidth + 200
        );

        if (candidatePoints.length === 0) return;

        const eid = addEntity(this.world);
        addComponent(this.world, Position, eid);
        addComponent(this.world, Velocity, eid);
        addComponent(this.world, Enemy, eid);
        addComponent(this.world, EnemyType, eid);
        addComponent(this.world, Health, eid);
        addComponent(this.world, Renderable, eid);

        const spawnPoint = Phaser.Math.RND.pick(candidatePoints);
        const x = spawnPoint.x;
        const y = spawnPoint.y;

        // Decide type based on level
        let type = 0; // Default Chaser
        if (this.currentLevel >= 2 && Math.random() < 0.3) type = 1; // Charger starts at Lvl 2
        if (this.currentLevel >= 3 && Math.random() < 0.2) type = 2; // Shooter starts at Lvl 3

        EnemyType.type[eid] = type;

        let hp = 30 + (this.currentLevel * 10);
        if (this.difficulty === 'EASY') hp *= 0.5;
        if (this.difficulty === 'HARD') hp *= 1.5;

        Position.x[eid] = x;
        Position.y[eid] = y;
        Health.current[eid] = hp;
        Health.max[eid] = hp;

        const enemy = this.matter.add.sprite(x, y, 'enemy');
        enemy.setData('type', 'enemy');
        enemy.setData('eid', eid);
        enemy.setFixedRotation();

        // Visual distinction
        if (type === 1) enemy.setTint(0xffaa00); // Orange
        if (type === 2) enemy.setTint(0xff0000); // Red

        this.eidToSprite.set(eid, enemy);
    }

    handleHit(projectileSprite, enemySprite) {
        // Safety checks
        if (!projectileSprite || !enemySprite) return;
        if (!projectileSprite.active || !enemySprite.active) return;

        const pEid = projectileSprite.getData('eid');
        const eEid = enemySprite.getData('eid');

        if (pEid !== undefined && this.eidToSprite.has(pEid)) {
            projectileSprite.destroy();
            this.eidToSprite.delete(pEid);
            try {
                removeEntity(this.world, pEid);
            } catch (e) {
                // Entity may already be removed
            }
        }

        if (eEid !== undefined && this.eidToSprite.has(eEid)) {
            Health.current[eEid] -= 10;

            if (Health.current[eEid] <= 0) {
                // Enemy Killed
                if (enemySprite.active) {
                    enemySprite.destroy();
                }
                this.eidToSprite.delete(eEid);
                try {
                    removeEntity(this.world, eEid);
                } catch (e) {
                    // Entity may already be removed
                }

                // Progression
                PlayerState.kills[this.pid]++;
                const kills = PlayerState.kills[this.pid];

                // Check upgrade
                if (kills % 10 === 0) { // Every 10 kills
                    PlayerState.weaponLevel[this.pid]++;
                    const lvl = PlayerState.weaponLevel[this.pid];

                    const txt = this.add.text(this.cameras.main.centerX, this.cameras.main.centerY - 100, `WEAPON UPGRADED! LVL ${lvl}`, {
                        fontSize: '32px',
                        color: '#ffff00',
                        fontStyle: 'bold'
                    }).setOrigin(0.5).setScrollFactor(0);

                    this.tweens.add({
                        targets: txt,
                        y: txt.y - 50,
                        alpha: 0,
                        duration: 2000,
                        onComplete: () => txt.destroy()
                    });
                }

                this.hitStop = 100;

                // Save Game on Kill
                const saveData = {
                    kills: PlayerState.kills[this.pid],
                    weaponLevel: PlayerState.weaponLevel[this.pid],
                    difficulty: this.difficulty,
                    level: this.currentLevel
                };
                localStorage.setItem('neon-breach-save', JSON.stringify(saveData));
            } else if (enemySprite.active) {
                // Hit flash - only if sprite is still active
                this.tweens.add({
                    targets: enemySprite,
                    tint: 0xffffff,
                    duration: 50,
                    yoyo: true,
                    onComplete: () => {
                        if (!enemySprite.active) return;
                        // Restore previous tint based on type
                        const type = EnemyType.type[eEid];
                        if (type === 1) enemySprite.setTint(0xffaa00);
                        else if (type === 2) enemySprite.setTint(0xff0000);
                        else enemySprite.clearTint();
                    }
                });
            }
        }
    }

    createMap() {
        const TILE_SIZE = this.TILE_SIZE;
        const MAP_WIDTH = this.MAP_WIDTH;
        const MAP_HEIGHT = this.MAP_HEIGHT;
        const COLS = Math.ceil(MAP_WIDTH / TILE_SIZE);
        const ROWS = Math.ceil(MAP_HEIGHT / TILE_SIZE);

        this.grid = [];
        for (let y = 0; y < ROWS; y++) {
            this.grid[y] = [];
            for (let x = 0; x < COLS; x++) {
                this.grid[y][x] = 1;
            }
        }

        // Tunnel Generation: Brownian path
        let currentY = Math.floor(ROWS / 2);
        let currentX = 2;
        const tunnelWidth = 5;

        this.validSpawnPoints = [];

        while (currentX < COLS - 5) {
            // Carve tunnel
            for (let dy = -Math.floor(tunnelWidth / 2); dy <= Math.floor(tunnelWidth / 2); dy++) {
                let ty = currentY + dy;
                if (ty > 1 && ty < ROWS - 1) {
                    this.grid[ty][currentX] = 0;
                    this.validSpawnPoints.push({ x: currentX * TILE_SIZE + TILE_SIZE / 2, y: ty * TILE_SIZE + TILE_SIZE / 2 });
                }
            }

            // Move forward
            currentX++;

            // Randomly shift height
            if (Math.random() < 0.3) {
                currentY += Phaser.Math.Between(-1, 1);
                currentY = Phaser.Math.Clamp(currentY, 3, ROWS - 4);
            }

            // Chance to add a pillar/obstacle
            if (Math.random() < 0.05 && currentX > 10) {
                const pillarDir = Math.random() < 0.5 ? 1 : -1; // Top or Bottom
                const pillarHeight = Phaser.Math.Between(1, 2);
                for (let ph = 0; ph < pillarHeight; ph++) {
                    let ty = currentY + (pillarDir * (Math.floor(tunnelWidth / 2) + ph));
                    if (ty > 0 && ty < ROWS) this.grid[ty][currentX] = 1;
                }
            }
        }

        // End Goal Room
        for (let x = COLS - 5; x < COLS - 1; x++) {
            for (let y = currentY - 3; y <= currentY + 3; y++) {
                if (y > 0 && y < ROWS) this.grid[y][x] = 0;
            }
        }

        const terrainGraphics = this.add.graphics();
        terrainGraphics.setDepth(-1); // Behind everything

        // Pass 1: Draw floor tiles
        terrainGraphics.fillStyle(0x050510, 1);
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (this.grid[y][x] === 0) {
                    terrainGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                }
            }
        }

        // Pass 2: Draw walls and create merged physics bodies
        terrainGraphics.fillStyle(0x222222, 1);
        terrainGraphics.lineStyle(2, 0x00ffff, 0.5);

        for (let y = 0; y < ROWS; y++) {
            let startX = -1;
            for (let x = 0; x < COLS; x++) {
                const isWall = this.grid[y][x] === 1;
                const px = x * TILE_SIZE;
                const py = y * TILE_SIZE;

                if (isWall) {
                    // Check if this wall is visible (has at least one floor neighbor)
                    let shouldDraw = false;
                    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                    for (let d = 0; d < dirs.length; d++) {
                        const ny = y + dirs[d][0];
                        const nx = x + dirs[d][1];
                        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && this.grid[ny][nx] === 0) {
                            shouldDraw = true;
                            break;
                        }
                    }

                    if (shouldDraw) {
                        terrainGraphics.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                        terrainGraphics.strokeRect(px, py, TILE_SIZE, TILE_SIZE);

                        // Physics body merging (row-based)
                        if (startX === -1) startX = x;
                    } else if (startX !== -1) {
                        // End of a merged segment
                        const width = (x - startX) * TILE_SIZE;
                        this.matter.add.rectangle((startX * TILE_SIZE) + width / 2, py + TILE_SIZE / 2, width, TILE_SIZE, { isStatic: true });
                        startX = -1;
                    }
                } else {
                    if (startX !== -1) {
                        // End of a merged segment because we hit a floor
                        const width = (x - startX) * TILE_SIZE;
                        this.matter.add.rectangle((startX * TILE_SIZE) + width / 2, py + TILE_SIZE / 2, width, TILE_SIZE, { isStatic: true });
                        startX = -1;
                    }
                }
            }
            // End of row segment
            if (startX !== -1) {
                const width = (COLS - startX) * TILE_SIZE;
                this.matter.add.rectangle((startX * TILE_SIZE) + width / 2, y * TILE_SIZE + TILE_SIZE / 2, width, TILE_SIZE, { isStatic: true });
            }
        }

        // Add Goal Zone
        const goalX = (COLS - 3) * TILE_SIZE;
        const goalY = currentY * TILE_SIZE;
        this.goalZone = this.add.rectangle(goalX, goalY, TILE_SIZE * 2, TILE_SIZE * 4, 0x00ff00, 0.3);
        this.add.text(goalX, goalY - 100, 'LEVEL EXIT', { fontSize: '24px', color: '#00ff00' }).setOrigin(0.5);

        // Start Position
        const startX = 5 * TILE_SIZE;
        const startY = Math.floor(ROWS / 2) * TILE_SIZE;
        const playerSprite = this.eidToSprite.get(this.pid);
        if (playerSprite) {
            playerSprite.setPosition(startX, startY);
            Position.x[this.pid] = startX;
            Position.y[this.pid] = startY;
        }

        this.matter.world.setBounds(0, 0, this.MAP_WIDTH, this.MAP_HEIGHT);
        this.cameras.main.setBounds(0, 0, this.MAP_WIDTH, this.MAP_HEIGHT);
    }
}
