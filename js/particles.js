import { Vec2 } from './vec2.js';

/**
 * Lightweight particle emitter for boost flames, goal explosions, and sparks.
 */
export class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    /** Emit boost exhaust behind a player. */
    emitBoost(x, y, angle, color) {
        const backAngle = angle + Math.PI;
        for (let i = 0; i < 3; i++) {
            const spread = (Math.random() - 0.5) * 0.7;
            const speed  = 180 + Math.random() * 120;
            this.particles.push({
                x, y,
                vx: Math.cos(backAngle + spread) * speed,
                vy: Math.sin(backAngle + spread) * speed,
                life: 1,
                maxLife: 0.18 + Math.random() * 0.14,
                r: 6 + Math.random() * 5,
                color,
                type: 'boost',
            });
        }
    }

    /** Emit dash burst. */
    emitDash(x, y, angle, color) {
        for (let i = 0; i < 16; i++) {
            const a = angle + (Math.random() - 0.5) * Math.PI;
            const s = 200 + Math.random() * 400;
            this.particles.push({
                x, y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s,
                life: 1,
                maxLife: 0.22 + Math.random() * 0.12,
                r: 4 + Math.random() * 6,
                color,
                type: 'dash',
            });
        }
    }

    /** Ball hit spark. */
    emitHit(x, y, vx, vy) {
        const count = 10 + Math.floor(Math.random() * 8);
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 60 + Math.random() * 160;
            this.particles.push({
                x, y,
                vx: Math.cos(a) * s + vx * 0.3,
                vy: Math.sin(a) * s + vy * 0.3,
                life: 1,
                maxLife: 0.25 + Math.random() * 0.2,
                r: 2 + Math.random() * 4,
                color: `hsl(${40 + Math.random() * 30}, 100%, ${70 + Math.random() * 20}%)`,
                type: 'spark',
            });
        }
    }

    /** Big goal celebration explosion. */
    emitGoal(x, y, color) {
        for (let i = 0; i < 60; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 120 + Math.random() * 380;
            this.particles.push({
                x, y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s,
                life: 1,
                maxLife: 0.6 + Math.random() * 0.6,
                r: 4 + Math.random() * 10,
                color,
                type: 'goal',
            });
        }
    }

    /** Ball trail dot. */
    emitTrail(x, y, speed) {
        const intensity = Math.min(1, speed / 800);
        if (Math.random() > intensity * 0.7) return;
        this.particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            life: 1,
            maxLife: 0.12 + Math.random() * 0.1,
            r: 3 + Math.random() * 3,
            color: `rgba(255,255,255,0.7)`,
            type: 'trail',
        });
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x    += p.vx * dt;
            p.y    += p.vy * dt;
            p.life -= dt / p.maxLife;
            // light gravity for goal particles
            if (p.type === 'goal') p.vy += 200 * dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        for (const p of this.particles) {
            const alpha = Math.max(0, p.life);
            ctx.save();
            ctx.globalAlpha = alpha * (p.type === 'boost' ? 0.75 : 0.9);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }
}
