import { defineComponent, Types } from 'bitecs';

export const Position = defineComponent({ x: Types.f32, y: Types.f32 });
export const Velocity = defineComponent({ x: Types.f32, y: Types.f32 });
export const Player = defineComponent();
export const Input = defineComponent({
    up: Types.ui8,
    down: Types.ui8,
    left: Types.ui8,
    right: Types.ui8,
    fire: Types.ui8,
    mouseX: Types.f32,
    mouseY: Types.f32
});
export const Renderable = defineComponent();
export const Projectile = defineComponent();
export const Lifetime = defineComponent({ remaining: Types.f32 }); // in ms
export const Enemy = defineComponent();
export const EnemyType = defineComponent({ type: Types.ui8 }); // 0: Chaser, 1: Charger, 2: Shooter
export const Health = defineComponent({ current: Types.f32, max: Types.f32 });
export const PlayerState = defineComponent({ kills: Types.ui32, weaponLevel: Types.ui8 });
export const Level = defineComponent({ current: Types.ui8 });
