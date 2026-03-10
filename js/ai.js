import { Vec2 }  from './vec2.js';
import { FIELD, GOAL, PLAYER } from './constants.js';

const STATES = { DEFEND: 0, ATTACK: 1, CHASE: 2, CLEAR: 3 };

/**
 * Rule-based AI controller.
 * Each frame it sets `player.controls` based on ball position / velocity.
 *
 * Difficulty levels:
 *   0 = easy   (slow reaction, no boost)
 *   1 = medium  (moderate)
 *   2 = hard    (aggressive, good aiming)
 */
export class AI {
    constructor(player, difficulty = 1) {
        this.player     = player;
        this.difficulty = difficulty;
        this.state      = STATES.DEFEND;
        this.thinkTimer = 0;
        this.targetPos  = new Vec2();
    }

    update(dt, ball, oppPlayer) {
        this.thinkTimer -= dt;

        const ball_pos = ball.pos;
        const pl_pos   = this.player.pos;

        // ── field geometry ────────────────────────────────────────────────────
        const fx = FIELD.x, fy = FIELD.y, fw = FIELD.w, fh = FIELD.h;
        const fieldCenterX = fx + fw / 2;
        const fieldCenterY = fy + fh / 2;

        // orange (team 1) defends the right goal → attack left goal
        const ownGoalX    = this.player.team === 0 ? fx                : fx + fw;
        const attackGoalX = this.player.team === 0 ? fx + fw           : fx;
        const attackGoalY = fieldCenterY;

        // ── decide state ───────────────────────────────────────────────────────
        if (this.thinkTimer <= 0) {
            this.thinkTimer = this.difficulty === 2 ? 0.05
                            : this.difficulty === 1 ? 0.12
                            :                         0.22;

            const distBallToOwnGoal = Math.abs(ball_pos.x - ownGoalX);
            const distPlToBall      = pl_pos.dist(ball_pos);
            const ballMovingToGoal  = this.player.team === 0
                ? ball.vel.x < -50 : ball.vel.x > 50;

            if (distBallToOwnGoal < 280 || ballMovingToGoal) {
                this.state = STATES.DEFEND;
            } else if (distPlToBall < 120 && Math.abs(ball_pos.x - attackGoalX) < 500) {
                this.state = STATES.ATTACK;
            } else {
                this.state = STATES.CHASE;
            }
        }

        // ── compute target ────────────────────────────────────────────────────
        let target = null;
        let wantBoost = false;
        let wantDash  = false;

        const predictDt = this.difficulty === 2 ? 0.4
                        : this.difficulty === 1 ? 0.2
                        :                         0.1;
        // simple linear prediction of ball pos
        const predBall = ball_pos.add(ball.vel.mul(predictDt));

        if (this.state === STATES.DEFEND) {
            // position between ball and own goal
            const gx = ownGoalX + (this.player.team === 0 ? 80 : -80);
            const gy = clamp(ball_pos.y, fy + 60, fy + fh - 60);
            target = new Vec2(gx, gy);
            wantBoost = pl_pos.dist(ball_pos) > 200 && this.difficulty > 0;
        } else if (this.state === STATES.ATTACK) {
            // aim for a spot behind the ball along the shooting line
            const shootDir = new Vec2(attackGoalX - predBall.x, attackGoalY - predBall.y).normalize();
            const approachDist = 55 + this.player.radius;
            target = predBall.sub(shootDir.mul(approachDist));
            wantBoost = true;

            const distToApproach = pl_pos.dist(target);
            if (distToApproach < 30 && this.difficulty >= 1) wantDash = true;
        } else { // CHASE
            target = predBall.clone();
            wantBoost = pl_pos.dist(predBall) > 300 && this.difficulty > 0;
        }

        // ── steer toward target ───────────────────────────────────────────────
        const toTarget = target.sub(pl_pos);
        const dist = toTarget.length();

        let dir = null;
        if (dist > 8) {
            dir = { x: toTarget.x / dist, y: toTarget.y / dist };
        }

        // jitter for easy mode
        if (this.difficulty === 0 && dir) {
            dir.x += (Math.random() - 0.5) * 0.4;
            dir.y += (Math.random() - 0.5) * 0.4;
            const l = Math.hypot(dir.x, dir.y);
            if (l > 0) { dir.x /= l; dir.y /= l; }
            wantBoost = false;
        }

        // ── write controls ────────────────────────────────────────────────────
        this.player.controls.dir   = dist > 8 ? dir : null;
        this.player.controls.boost = wantBoost && this.player.boost > 0;
        this.player.controls.dash  = wantDash;
    }
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
