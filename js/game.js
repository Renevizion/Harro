import { Vec2 }          from './vec2.js';
import { CANVAS_W, CANVAS_H, FIELD, GOAL, BOOST_PADS, GAME_DURATION,
         PLAYER as PCONST, COL }  from './constants.js';
import { Input }          from './input.js';
import { ParticleSystem } from './particles.js';
import { Ball }           from './ball.js';
import { Player }         from './player.js';
import { AI }             from './ai.js';

// ─── game states ──────────────────────────────────────────────────────────────
const STATE = { MENU: 0, PLAYING: 1, GOAL: 2, OVERTIME: 3, OVER: 4 };

// ─── helpers ─────────────────────────────────────────────────────────────────
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx    = canvas.getContext('2d');

        // scale canvas to window
        this._resize();
        window.addEventListener('resize', () => this._resize());

        this.input     = new Input();
        this.particles = new ParticleSystem();
        this.ball      = new Ball();

        // ── players ───────────────────────────────────────────────────────────
        const cx = FIELD.x + FIELD.w / 2;
        const cy = FIELD.y + FIELD.h / 2;
        this.p1 = new Player(0, new Vec2(cx - 180, cy));  // blue  (human)
        this.p2 = new Player(1, new Vec2(cx + 180, cy));  // orange

        this.ai = null;   // set when vs-AI mode chosen
        this.p2IsHuman = true;

        // ── boost pads runtime state ──────────────────────────────────────────
        this.boostPads = BOOST_PADS.map(bp => ({ ...bp, active: true, cooldown: 0 }));

        // ── scoring ───────────────────────────────────────────────────────────
        this.score  = [0, 0];
        this.timeLeft = GAME_DURATION;
        this.goalTimer = 0;
        this.overTimer = 0;

        // ── state ─────────────────────────────────────────────────────────────
        this.state = STATE.MENU;
        this._setupMenu();

        // ── start loop ────────────────────────────────────────────────────────
        this._last = performance.now();
        requestAnimationFrame(ts => this._loop(ts));
    }

    // ─── menu ─────────────────────────────────────────────────────────────────
    _setupMenu() {
        document.getElementById('menu').style.display = 'flex';
        document.getElementById('hud').style.display  = 'none';

        document.getElementById('btn-1v1').onclick   = () => this._startGame(false);
        document.getElementById('btn-vsai').onclick  = () => this._startGame(true);
        document.getElementById('btn-vsai-hard').onclick = () => this._startGame(true, 2);
        document.getElementById('btn-menu').onclick  = () => location.reload();
    }

    _startGame(vsAI, diff = 1) {
        document.getElementById('menu').style.display   = 'none';
        document.getElementById('over').style.display   = 'none';
        document.getElementById('goal-flash').style.display = 'none';
        document.getElementById('hud').style.display    = 'flex';

        this.p2IsHuman = !vsAI;
        this.ai = vsAI ? new AI(this.p2, diff) : null;
        this.score     = [0, 0];
        this.timeLeft  = GAME_DURATION;
        this.goalTimer = 0;

        this.p1.reset();
        this.p2.reset();
        this.ball.reset();
        this.ball.kickoff();
        this.boostPads.forEach(p => { p.active = true; p.cooldown = 0; });
        this.particles.particles.length = 0;

        this.state = STATE.PLAYING;
    }

    // ─── main loop ────────────────────────────────────────────────────────────
    _loop(ts) {
        const dt = Math.min((ts - this._last) / 1000, 0.05);
        this._last = ts;

        if (this.state !== STATE.MENU) {
            this._update(dt);
        }
        this._draw();
        this.input.flush();
        requestAnimationFrame(t => this._loop(t));
    }

    // ─── update ───────────────────────────────────────────────────────────────
    _update(dt) {
        if (this.state === STATE.OVER) return;

        if (this.state === STATE.GOAL) {
            this.goalTimer -= dt;
            if (this.goalTimer <= 0) {
                this._resetAfterGoal();
            }
            this.particles.update(dt);
            return;
        }

        // ── timer ─────────────────────────────────────────────────────────────
        if (this.state === STATE.PLAYING) {
            this.timeLeft -= dt;
            if (this.timeLeft <= 0) {
                this.timeLeft = 0;
                if (this.score[0] !== this.score[1]) {
                    this._endGame();
                    return;
                }
                // tied → overtime (sudden death)
                this.state = STATE.OVERTIME;
            }
        }

        // ── read input (human p1) ─────────────────────────────────────────────
        this.p1.controls.dir   = this.input.p1Dir;
        this.p1.controls.boost = this.input.p1Boost;
        this.p1.controls.dash  = this.input.p1Dash;

        if (this.p2IsHuman) {
            this.p2.controls.dir   = this.input.p2Dir;
            this.p2.controls.boost = this.input.p2Boost;
            this.p2.controls.dash  = this.input.p2Dash;
        } else if (this.ai) {
            this.ai.update(dt, this.ball, this.p1);
        }

        // ── update entities ───────────────────────────────────────────────────
        this.p1.update(dt, this.particles);
        this.p2.update(dt, this.particles);
        this.ball.update(dt);
        this.particles.update(dt);

        // ── boost pads ────────────────────────────────────────────────────────
        this._updateBoostPads(dt);

        // ── collisions ───────────────────────────────────────────────────────
        this._collidePlayers();
        this._collideBallPlayer(this.p1);
        this._collideBallPlayer(this.p2);

        // ── ball trail ────────────────────────────────────────────────────────
        this.particles.emitTrail(this.ball.pos.x, this.ball.pos.y, this.ball.vel.length());

        // ── goal check ────────────────────────────────────────────────────────
        const scoredIn = this.ball.checkGoal();
        if (scoredIn !== -1) {
            // scoredIn = 0 means ball entered left goal → team 1 (orange) scored
            // scoredIn = 1 means ball entered right goal → team 0 (blue) scored
            const scorer = scoredIn === 0 ? 1 : 0;
            this._onGoal(scorer);
        }

        // ── HUD ───────────────────────────────────────────────────────────────
        this._updateHUD();
    }

    _updateBoostPads(dt) {
        for (const pad of this.boostPads) {
            if (!pad.active) {
                pad.cooldown -= dt;
                if (pad.cooldown <= 0) {
                    pad.active = true;
                }
                continue;
            }

            for (const player of [this.p1, this.p2]) {
                const dx = player.pos.x - pad.x;
                const dy = player.pos.y - pad.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < player.radius + pad.r) {
                    player.boost = Math.min(PCONST.boostCapacity, player.boost + pad.amount);
                    pad.active   = false;
                    pad.cooldown = pad.respawn;
                }
            }
        }
    }

    _collideBallPlayer(player) {
        const bpos = this.ball.pos;
        const ppos = player.pos;
        const dx   = bpos.x - ppos.x;
        const dy   = bpos.y - ppos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minD = this.ball.radius + player.radius;

        if (dist >= minD || dist < 0.001) return;

        // normal from player to ball
        const nx = dx / dist;
        const ny = dy / dist;

        // separate
        const overlap = minD - dist;
        const totalMass = this.ball.mass + player.mass;
        bpos.x += nx * overlap * (player.mass / totalMass);
        bpos.y += ny * overlap * (player.mass / totalMass);
        ppos.x -= nx * overlap * (this.ball.mass / totalMass);
        ppos.y -= ny * overlap * (this.ball.mass / totalMass);

        // relative velocity along normal
        const relVx = this.ball.vel.x - player.vel.x;
        const relVy = this.ball.vel.y - player.vel.y;
        const relVn = relVx * nx + relVy * ny;

        if (relVn >= 0) return;  // already separating

        const rest = PCONST.restitution;
        const j    = -(1 + rest) * relVn / (1 / this.ball.mass + 1 / player.mass);

        // extra kick from dashing
        const extraFactor = player.isDashing ? 2.2 : 1.0;

        this.ball.vel.x   += (j / this.ball.mass)   * nx * extraFactor;
        this.ball.vel.y   += (j / this.ball.mass)   * ny * extraFactor;
        player.vel.x      -= (j / player.mass)      * nx * 0.3;
        player.vel.y      -= (j / player.mass)      * ny * 0.3;

        this.ball.spin = relVy * 0.08;

        // sparks
        this.particles.emitHit(
            (bpos.x + ppos.x) / 2,
            (bpos.y + ppos.y) / 2,
            this.ball.vel.x, this.ball.vel.y,
        );
    }

    _collidePlayers() {
        const a = this.p1, b = this.p2;
        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minD = a.radius + b.radius;
        if (dist >= minD || dist < 0.001) return;

        const nx = dx / dist, ny = dy / dist;
        const overlap = minD - dist;
        a.pos.x -= nx * overlap * 0.5;
        a.pos.y -= ny * overlap * 0.5;
        b.pos.x += nx * overlap * 0.5;
        b.pos.y += ny * overlap * 0.5;

        const relVn = (b.vel.x - a.vel.x) * nx + (b.vel.y - a.vel.y) * ny;
        if (relVn >= 0) return;
        const j = -0.5 * relVn;
        a.vel.x -= j * nx; a.vel.y -= j * ny;
        b.vel.x += j * nx; b.vel.y += j * ny;
    }

    _onGoal(scorerTeam) {
        this.score[scorerTeam]++;
        const color = scorerTeam === 0 ? COL.blueGlow : COL.orangeGlow;

        // explosion at goal mouth
        const goalX = scorerTeam === 0
            ? FIELD.x + FIELD.w
            : FIELD.x;
        this.particles.emitGoal(goalX, FIELD.y + FIELD.h / 2, color);

        // flash overlay
        const flash = document.getElementById('goal-flash');
        const scorer = scorerTeam === 0 ? 'BLUE' : 'ORANGE';
        flash.querySelector('.goal-team').textContent = scorer + ' SCORES!';
        flash.style.display = 'flex';
        flash.style.borderColor = color;

        this.state     = STATE.GOAL;
        this.goalTimer = 2.4;
    }

    _resetAfterGoal() {
        document.getElementById('goal-flash').style.display = 'none';
        this.p1.reset();
        this.p2.reset();
        this.ball.reset();
        this.ball.kickoff();
        this.particles.particles.length = 0;
        this.state = this.timeLeft > 0 ? STATE.PLAYING : STATE.OVERTIME;
    }

    _endGame() {
        this.state = STATE.OVER;
        const winner = this.score[0] > this.score[1] ? 'BLUE' : 'ORANGE';
        const over   = document.getElementById('over');
        over.querySelector('.winner-text').textContent = winner + ' WINS!';
        over.querySelector('.final-score').textContent =
            this.score[0] + ' – ' + this.score[1];
        over.style.borderColor = this.score[0] > this.score[1] ? COL.blueGlow : COL.orangeGlow;
        over.style.display = 'flex';
    }

    _updateHUD() {
        document.getElementById('score-blue').textContent   = this.score[0];
        document.getElementById('score-orange').textContent = this.score[1];

        const m = Math.floor(this.timeLeft / 60);
        const s = Math.floor(this.timeLeft % 60);
        document.getElementById('timer').textContent =
            m + ':' + String(s).padStart(2, '0');

        if (this.state === STATE.OVERTIME) {
            document.getElementById('timer').textContent = 'OVERTIME';
        }
    }

    // ─── draw ─────────────────────────────────────────────────────────────────
    _draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

        // background
        ctx.fillStyle = COL.bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        if (this.state === STATE.MENU) {
            this._drawMenuBg();
        } else {
            this._drawField();
            this._drawBoostPads();
            this.particles.draw(ctx);
            this.p1.draw(ctx);
            this.p2.draw(ctx);
            this.ball.draw(ctx);
            this._drawBoostMeters();
        }
    }

    _drawMenuBg() {
        const ctx = this.ctx;
        // animated dots
        const t = performance.now() / 1000;
        for (let i = 0; i < 40; i++) {
            const x = ((i * 137 + t * 20) % CANVAS_W);
            const y = ((i * 97  + t * 15) % CANVAS_H);
            ctx.beginPath();
            ctx.arc(x, y, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${0.06 + 0.04 * Math.sin(t + i)})`;
            ctx.fill();
        }
    }

    _drawField() {
        const ctx = this.ctx;
        const { x, y, w, h, cornerR } = FIELD;

        // ── grass ─────────────────────────────────────────────────────────────
        ctx.save();
        this._clipField();

        // alternating stripes
        const stripeW = w / 10;
        for (let i = 0; i < 10; i++) {
            ctx.fillStyle = i % 2 === 0 ? COL.field : COL.fieldDark;
            ctx.fillRect(x + i * stripeW, y, stripeW, h);
        }
        ctx.restore();

        // ── field border ──────────────────────────────────────────────────────
        ctx.beginPath();
        this._fieldPath();
        ctx.strokeStyle = COL.fieldLineBright;
        ctx.lineWidth   = 3;
        ctx.stroke();

        // ── centre line ───────────────────────────────────────────────────────
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w / 2, y + h);
        ctx.strokeStyle = COL.fieldLine;
        ctx.lineWidth   = 2;
        ctx.stroke();

        // ── centre circle ─────────────────────────────────────────────────────
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 80, 0, Math.PI * 2);
        ctx.strokeStyle = COL.fieldLine;
        ctx.lineWidth   = 2;
        ctx.stroke();

        // ── penalty arcs ──────────────────────────────────────────────────────
        ctx.beginPath();
        ctx.arc(x + 120, y + h / 2, 70, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.strokeStyle = COL.fieldLine;
        ctx.lineWidth   = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x + w - 120, y + h / 2, 70, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();

        // ── goals ─────────────────────────────────────────────────────────────
        this._drawGoal(ctx, 0);
        this._drawGoal(ctx, 1);
    }

    _clipField() {
        const ctx = this.ctx;
        ctx.beginPath();
        this._fieldPath();
        ctx.clip();
    }

    _fieldPath() {
        const ctx = this.ctx;
        const { x, y, w, h, cornerR } = FIELD;
        ctx.moveTo(x + cornerR, y);
        ctx.lineTo(x + w - cornerR, y);
        ctx.arcTo(x + w, y,     x + w, y + cornerR,     cornerR);
        ctx.lineTo(x + w, y + h - cornerR);
        ctx.arcTo(x + w, y + h, x + w - cornerR, y + h, cornerR);
        ctx.lineTo(x + cornerR, y + h);
        ctx.arcTo(x,     y + h, x,     y + h - cornerR, cornerR);
        ctx.lineTo(x,     y + cornerR);
        ctx.arcTo(x,     y,     x + cornerR, y,          cornerR);
        ctx.closePath();
    }

    _drawGoal(ctx, side) {
        const { x, y, w, h } = FIELD;
        const { depth, height } = GOAL;
        const gy = y + h / 2;
        const gTop    = gy - height / 2;
        const gBottom = gy + height / 2;

        let gx, dir;
        if (side === 0) { gx = x;     dir = -1; }  // left goal, opens left
        else            { gx = x + w; dir =  1; }  // right goal, opens right

        const col  = side === 0 ? COL.goalBlue  : COL.goalOrange;
        const glow = side === 0 ? COL.blueGlow  : COL.orangeGlow;

        // fill
        ctx.fillStyle = col;
        ctx.fillRect(gx + dir * depth * (dir > 0 ? 0 : 1),
                     gTop, depth, height);

        // net grid
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth   = 1;
        for (let yy = gTop; yy <= gBottom; yy += 25) {
            ctx.beginPath();
            ctx.moveTo(gx, yy);
            ctx.lineTo(gx + dir * depth, yy);
            ctx.stroke();
        }
        for (let xx = 0; xx <= depth; xx += 20) {
            ctx.beginPath();
            ctx.moveTo(gx + dir * xx, gTop);
            ctx.lineTo(gx + dir * xx, gBottom);
            ctx.stroke();
        }

        // goal frame
        ctx.strokeStyle = glow;
        ctx.lineWidth   = 3;
        ctx.beginPath();
        ctx.moveTo(gx, gTop);
        ctx.lineTo(gx + dir * depth, gTop);
        ctx.lineTo(gx + dir * depth, gBottom);
        ctx.lineTo(gx, gBottom);
        ctx.stroke();
    }

    _drawBoostPads() {
        const ctx = this.ctx;
        const t   = performance.now() / 1000;

        for (const pad of this.boostPads) {
            const { x, y, r, active, large, cooldown } = pad;
            if (!active) {
                // faded respawn indicator
                const frac = 1 - cooldown / pad.respawn;
                ctx.beginPath();
                ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
                ctx.strokeStyle = large ? COL.padLarge : COL.padSmall;
                ctx.globalAlpha = 0.3;
                ctx.lineWidth   = 2;
                ctx.stroke();
                ctx.globalAlpha = 1;
                continue;
            }

            const pulse = 0.8 + 0.2 * Math.sin(t * 3 + x * 0.01);

            // outer glow
            const grd = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2);
            grd.addColorStop(0, (large ? COL.padLarge : COL.padSmall) + 'cc');
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.beginPath();
            ctx.arc(x, y, r * 2, 0, Math.PI * 2);
            ctx.fillStyle = grd;
            ctx.globalAlpha = pulse * 0.5;
            ctx.fill();
            ctx.globalAlpha = 1;

            // body
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = large ? COL.padLarge : COL.padSmall;
            ctx.globalAlpha = pulse;
            ctx.fill();
            ctx.globalAlpha = 1;

            // label
            ctx.fillStyle = '#000';
            ctx.font = `bold ${large ? 11 : 8}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(large ? '100' : '25', x, y);
        }
        ctx.textBaseline = 'alphabetic';
    }

    _drawBoostMeters() {
        const ctx = this.ctx;
        const mw = 160, mh = 14;

        // P1 Blue – bottom left
        const p1x = FIELD.x + 10;
        const p1y = FIELD.y + FIELD.h + 20;
        _drawMeter(ctx, p1x, p1y, mw, mh, this.p1.boost / PCONST.boostCapacity, COL.blue, COL.blueGlow, this.p1.isBoosting);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('BOOST  P1', p1x, p1y - 4);

        // P2 Orange – bottom right
        const p2x = FIELD.x + FIELD.w - mw - 10;
        const p2y = FIELD.y + FIELD.h + 20;
        _drawMeter(ctx, p2x, p2y, mw, mh, this.p2.boost / PCONST.boostCapacity, COL.orange, COL.orangeGlow, this.p2.isBoosting);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('BOOST  P2', p2x + mw, p2y - 4);
    }

    // ─── resize ───────────────────────────────────────────────────────────────
    _resize() {
        const scaleX = window.innerWidth  / CANVAS_W;
        const scaleY = window.innerHeight / CANVAS_H;
        const scale  = Math.min(scaleX, scaleY);
        this.canvas.style.width  = CANVAS_W * scale + 'px';
        this.canvas.style.height = CANVAS_H * scale + 'px';
        this.canvas.width  = CANVAS_W;
        this.canvas.height = CANVAS_H;
    }
}

function _drawMeter(ctx, x, y, w, h, frac, col, glow, active) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.fill();

    if (frac > 0) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(x, y, w * frac, h, 3);
        ctx.fill();

        if (active) {
            ctx.fillStyle = glow;
            ctx.globalAlpha = 0.4;
            ctx.beginPath();
            ctx.roundRect(x, y, w * frac, h, 3);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
    }
}

// ─── entry point ─────────────────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
new Game(canvas);
