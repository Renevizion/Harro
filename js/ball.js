import { Vec2 }  from './vec2.js';
import { BALL, FIELD, GOAL, COL } from './constants.js';

/**
 * The ball – a physics circle with drag, wall bouncing, and goal detection.
 */
export class Ball {
    constructor() {
        this.pos = new Vec2();
        this.vel = new Vec2();
        this.radius = BALL.radius;
        this.mass   = BALL.mass;
        this.angle  = 0;         // visual spin
        this.spin   = 0;         // angular velocity (visual only)
        this.reset();
    }

    reset() {
        this.pos.set(
            FIELD.x + FIELD.w / 2,
            FIELD.y + FIELD.h / 2,
        );
        this.vel.set(0, 0);
        this.spin = 0;
    }

    /** Kick off with a random gentle velocity after a goal. */
    kickoff() {
        const angle = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.4);
        const dir   = Math.random() < 0.5 ? 1 : -1;
        this.vel.set(Math.cos(angle) * 200 * dir, Math.sin(angle) * 200);
    }

    update(dt) {
        // drag
        this.vel.mulSelf(Math.pow(BALL.drag, dt * 60));
        this.vel.limitSelf(BALL.maxSpeed);

        // integrate
        this.pos.x += this.vel.x * dt;
        this.pos.y += this.vel.y * dt;

        // visual spin decays
        this.spin *= 0.96;
        this.angle += this.spin * dt;

        this._wallCollide();
    }

    _wallCollide() {
        const fx = FIELD.x, fy = FIELD.y, fw = FIELD.w, fh = FIELD.h;
        const r  = this.radius;
        const goalTop    = fy + fh / 2 - GOAL.height / 2;
        const goalBottom = fy + fh / 2 + GOAL.height / 2;
        const restitution = BALL.wallRestitution;

        // ── left wall ────────────────────────────────────────────────────────
        const inGoalY = this.pos.y >= goalTop && this.pos.y <= goalBottom;
        if (this.pos.x - r < fx) {
            if (!inGoalY) {
                this.pos.x = fx + r;
                this.vel.x = Math.abs(this.vel.x) * restitution;
                this.spin = this.vel.y * 0.05;
            }
        }

        // ── right wall ───────────────────────────────────────────────────────
        if (this.pos.x + r > fx + fw) {
            if (!inGoalY) {
                this.pos.x = fx + fw - r;
                this.vel.x = -Math.abs(this.vel.x) * restitution;
                this.spin = this.vel.y * 0.05;
            }
        }

        // ── top wall ──────────────────────────────────────────────────────────
        if (this.pos.y - r < fy) {
            this.pos.y = fy + r;
            this.vel.y = Math.abs(this.vel.y) * restitution;
            this.spin  = this.vel.x * 0.05;
        }

        // ── bottom wall ───────────────────────────────────────────────────────
        if (this.pos.y + r > fy + fh) {
            this.pos.y = fy + fh - r;
            this.vel.y = -Math.abs(this.vel.y) * restitution;
            this.spin  = this.vel.x * 0.05;
        }

        // ── goal back walls ───────────────────────────────────────────────────
        // Left goal: ball x range  [fx - GOAL.depth, fx]
        const leftGoalX = fx - GOAL.depth;
        if (this.pos.x - r < leftGoalX && inGoalY) {
            this.pos.x = leftGoalX + r;
            this.vel.x = Math.abs(this.vel.x) * restitution;
        }
        const rightGoalX = fx + fw + GOAL.depth;
        if (this.pos.x + r > rightGoalX && inGoalY) {
            this.pos.x = rightGoalX - r;
            this.vel.x = -Math.abs(this.vel.x) * restitution;
        }
    }

    /**
     * Returns 0 (left goal scored), 1 (right goal scored), or -1 (no goal).
     * A goal is scored when the ball's centre passes the goal line.
     */
    checkGoal() {
        const fx = FIELD.x, fy = FIELD.y, fh = FIELD.h;
        const goalTop    = fy + fh / 2 - GOAL.height / 2;
        const goalBottom = fy + fh / 2 + GOAL.height / 2;
        const inGoalY = this.pos.y >= goalTop && this.pos.y <= goalBottom;

        if (!inGoalY) return -1;

        // fully inside left goal
        if (this.pos.x < fx - 5) return 0;
        // fully inside right goal
        if (this.pos.x > fx + FIELD.w + 5) return 1;

        return -1;
    }

    draw(ctx) {
        const { x, y } = this.pos;
        const r = this.radius;
        const speed = this.vel.length();

        // glow
        const glowSize = 10 + Math.min(20, speed / 50);
        const grd = ctx.createRadialGradient(x, y, r * 0.3, x, y, r + glowSize);
        grd.addColorStop(0, COL.ballGlow);
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.beginPath();
        ctx.arc(x, y, r + glowSize, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();

        // body
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = COL.ball;
        ctx.fill();

        // seam (rotates with spin)
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.angle);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, -0.8, 0.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, Math.PI - 0.8, Math.PI + 0.8);
        ctx.stroke();
        ctx.restore();
    }
}
