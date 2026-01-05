# Neon Breach

A high-octane 2D roguelike shooter built with **Phaser 3**, **Matter.js**, and **bitECS**.

## Project Status
- **Core Engine**: Vite + Phaser 3 + bitECS initialized.
- **Architecture**: ECS (Entity Component System) for game logic, decoupled from rendering.
- **Gameplay**:
  - Kinetic Movement (WASD) with physics-based friction.
  - 360° Mouse Aiming with custom reticle.
  - Shooting mechanics with projectile pooling logic (ECS).
  - Screen shake feedback and Hit stops.
  - Enemy AI ("Block Ninja") with chasing behavior.
  - Procedural map generation (Random Neon Blocks).
- **Aesthetics**: Cyberpunk/Neon visual direction established.

## How to Run

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open your browser at `http://localhost:5173`.

## Architecture
- **Entities**: Player, Projectile, Input, etc.
- **Systems**: 
  - `InputSystem`: Maps keyboard/mouse to ECS components.
  - `MovementSystem`: Applies forces to Matter.js bodies based on ECS state.
  - `ShootingSystem`: Handles firing logic and cooldowns.
  - `ProjectileSystem`: Manages projectile lifecycle.

## Next Steps
- Implement Enemy AI and "Block Ninja".
- Add "Room-stapling" procedural generation.
- Implement "Hit-stop" and more "Juice".
