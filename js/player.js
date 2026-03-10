import { Vec2 }  from './vec2.js';
import { PLAYER, BALL, FIELD, GOAL, COL } from './constants.js';

/**
 * A player entity.  Driven either by an Input object (human) or by the AI
 * controller (which writes into the same `controls` interface).
 *
 * controls: { dir: {x,y}|null, boost: bool, dash: bool }
 */
export class Player {
    /**
     * @param {number} team  0 = blue, 1 = orange
     * @param {Vec2}   startPos
     */
    constructor(team, startPos) {
        this.team     = team;
        this.startPos = startPos.clone();

        this.pos   = startPos.clone();
        this.vel   = new Vec2();
        this.angle = team === 0 ? 0 : Math.PI;  // face centre
        this.radius = PLAYER.radius;
        this.mass   = PLAYER.mass;

        this.boost     = PLAYER.boostCapacity;
        this.dashTimer = 0;   // remaining s of active dash
        this.dashCD    = 0;   // remaining cooldown s

        this.isDashing  = false;
        this.isBoosting = false;

        // Written each frame by human input or AI
        this.controls = { dir: null, boost: false, dash: false };
    }

    // ── main update ──────────────────────────────────────────────────────────
    update(dt, particles) {
        const ctrl = this.controls;
        const color = this.team === 0 ? COL.blueGlow : COL.orangeGlow;

        // ── dash timer ────────────────────────────────────────────────────────
        if (this.dashTimer > 0) {
            this.dashTimer -= dt;
            if (this.dashTimer <= 0) {
                this.dashTimer = 0;
                this.isDashing = false;
            }
        }
        if (this.dashCD > 0) this.dashCD -= dt;

        // ── activate dash ─────────────────────────────────────────────────────
        if (ctrl.dash && this.dashCD <= 0 && !this.isDashing) {
            this.isDashing = true;
            this.dashTimer = PLAYER.dashDuration;
            this.dashCD    = PLAYER.dashCooldown;

            const dir = ctrl.dir
                ? new Vec2(ctrl.dir.x, ctrl.dir.y)
                : Vec2.fromAngle(this.angle);

            this.vel.addSelf(dir.mul(PLAYER.dashImpulse));
            particles.emitDash(this.pos.x, this.pos.y, dir.angle(), color);
        }

        // ── movement ──────────────────────────────────────────────────────────
        const boosting = ctrl.boost && this.boost > 0 && !this.isDashing;
        this.isBoosting = boosting;

        if (ctrl.dir) {
            const dir = new Vec2(ctrl.dir.x, ctrl.dir.y);
            // face movement direction
            this.angle = dir.angle();

            const accel = PLAYER.accel;
            this.vel.addSelf(dir.mul(accel * dt));
        }

        // boost extra push
        if (boosting && ctrl.dir) {
            const dir = new Vec2(ctrl.dir.x, ctrl.dir.y);
            this.vel.addSelf(dir.mul(PLAYER.accel * 0.8 * dt));
            this.boost = Math.max(0, this.boost - PLAYER.boostDrain * dt);
            particles.emitBoost(this.pos.x, this.pos.y, this.angle, color);
        }

        // boost regen when not using boost
        if (!boosting && this.boost < PLAYER.boostCapacity) {
            this.boost = Math.min(PLAYER.boostCapacity,
                                  this.boost + PLAYER.boostRegen * dt);
        }

        // friction
        const fric = boosting ? PLAYER.boostFriction : PLAYER.friction;
        this.vel.mulSelf(Math.pow(fric, dt * 60));

        // speed cap
        const maxSpd = boosting ? PLAYER.boostSpeed
                     : this.isDashing ? PLAYER.dashImpulse * 1.1
                     : PLAYER.maxSpeed;
        this.vel.limitSelf(maxSpd);

        // integrate
        this.pos.x += this.vel.x * dt;
        this.pos.y += this.vel.y * dt;

        this._wallClamp();

        // reset dash flag for next frame
        this.controls.dash = false;
    }

    _wallClamp() {
        const r = this.radius;
        const fx = FIELD.x, fy = FIELD.y, fw = FIELD.w, fh = FIELD.h;

        if (this.pos.x - r < fx) { this.pos.x = fx + r; this.vel.x = Math.abs(this.vel.x) * 0.4; }
        if (this.pos.x + r > fx + fw) { this.pos.x = fx + fw - r; this.vel.x = -Math.abs(this.vel.x) * 0.4; }
        if (this.pos.y - r < fy) { this.pos.y = fy + r; this.vel.y = Math.abs(this.vel.y) * 0.4; }
        if (this.pos.y + r > fy + fh) { this.pos.y = fy + fh - r; this.vel.y = -Math.abs(this.vel.y) * 0.4; }
    }

    reset() {
        this.pos   = this.startPos.clone();
        this.vel.set(0, 0);
        this.angle  = this.team === 0 ? 0 : Math.PI;
        this.boost  = PLAYER.boostCapacity;
        this.dashCD = 0;
        this.dashTimer = 0;
        this.isDashing  = false;
        this.isBoosting = false;
    }

    // ── draw ─────────────────────────────────────────────────────────────────
    draw(ctx) {
        const { x, y } = this.pos;
        const r = this.radius;
        const col  = this.team === 0 ? COL.blue   : COL.orange;
        const glow = this.team === 0 ? COL.blueGlow : COL.orangeGlow;
        const dark = this.team === 0 ? COL.blueDark : COL.orangeDark;

        // glow ring
        const glowR = this.isBoosting ? r + 14 : r + 7;
        const grd = ctx.createRadialGradient(x, y, r * 0.6, x, y, glowR);
        grd.addColorStop(0, glow);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(x, y, glowR, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();

        // body
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();

        // edge
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = glow;
        ctx.lineWidth = this.isBoosting ? 3.5 : 2;
        ctx.stroke();

        // direction pip
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.angle);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r * 0.6, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // dash cooldown arc
        if (this.dashCD > 0) {
            const frac = 1 - this.dashCD / PLAYER.dashCooldown;
            ctx.beginPath();
            ctx.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    // ── draw boost meter ─────────────────────────────────────────────────────
    drawBoostMeter(ctx, mx, my, w, h) {
        const frac = this.boost / PLAYER.boostCapacity;
        const col  = this.team === 0 ? COL.blue : COL.orange;
        const glow = this.team === 0 ? COL.blueGlow : COL.orangeGlow;

        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.roundRect(mx - 2, my - 2, w + 4, h + 4, 4);
        ctx.fill();

        ctx.fillStyle = dark(frac, col);
        ctx.roundRect(mx, my, w, h, 3);
        ctx.fill();

        ctx.fillStyle = col;
        ctx.roundRect(mx, my, w * frac, h, 3);
        ctx.fill();

        if (this.isBoosting) {
            ctx.fillStyle = glow;
            ctx.globalAlpha = 0.35;
            ctx.roundRect(mx, my, w * frac, h, 3);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        // label
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BOOST', mx + w / 2, my + h + 14);

        function dark(f, c) {
            return 'rgba(0,0,0,0.3)';
        }
    }
}
