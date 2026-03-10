import * as THREE from 'three';
import { ARENA, BOOST_PADS, GAME_DURATION,
         PLAYER as PC, BALL as BC, COL } from './constants.js';
import { Input }    from './input.js';
import { Ball }     from './ball.js';
import { Player }   from './player.js';
import { AIBot }    from './ai.js';
import { buildArena } from './arena.js';

// ─── game states ──────────────────────────────────────────────────────────────
const STATE = { MENU: 0, PLAYING: 1, GOAL: 2, OVER: 3 };

class Game {
    constructor() {
        // ── Three.js renderer ─────────────────────────────────────────────────
        this.renderer = new THREE.WebGLRenderer({
            canvas:    document.getElementById('gameCanvas'),
            antialias: true,
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping       = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;

        // ── Scene ─────────────────────────────────────────────────────────────
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(COL.bg);
        this.scene.fog = new THREE.Fog(COL.bg, 90, 260);

        // ── Camera ────────────────────────────────────────────────────────────
        this.camera = new THREE.PerspectiveCamera(
            PC.fovNormal,
            window.innerWidth / window.innerHeight,
            0.1, 500,
        );
        this.scene.add(this.camera);

        // ── Input ─────────────────────────────────────────────────────────────
        this.input = new Input();

        // ── Entities ──────────────────────────────────────────────────────────
        this.player = new Player();
        this.player.setCamera(this.camera);
        this.ball   = new Ball(this.scene);
        this.ai     = new AIBot(this.scene, 1, 1);

        // ── Arena ─────────────────────────────────────────────────────────────
        buildArena(this.scene);

        // ── Boost pads ────────────────────────────────────────────────────────
        this._initBoostPads();

        // ── State ─────────────────────────────────────────────────────────────
        this.score     = [0, 0];
        this.timeLeft  = GAME_DURATION;
        this.goalTimer = 0;
        this.state     = STATE.MENU;
        this.vsAI      = true;

        // ── Event listeners ───────────────────────────────────────────────────
        window.addEventListener('resize', () => this._onResize());

        document.getElementById('gameCanvas').addEventListener('click', () => {
            if (this.state === STATE.PLAYING && !this.input.isPointerLocked) {
                document.getElementById('gameCanvas').requestPointerLock();
            }
        });

        document.addEventListener('pointerlockchange', () => {
            const locked = !!document.pointerLockElement;
            document.getElementById('click-to-play').style.display =
                (this.state === STATE.PLAYING && !locked) ? 'flex' : 'none';
        });

        // ── Menu ──────────────────────────────────────────────────────────────
        this._setupMenu();

        // ── Start render loop ─────────────────────────────────────────────────
        this._last = performance.now();
        requestAnimationFrame(ts => this._loop(ts));
    }

    // ─── Menu ─────────────────────────────────────────────────────────────────
    _setupMenu() {
        document.getElementById('menu').style.display = 'flex';
        document.getElementById('hud').style.display  = 'none';

        document.getElementById('btn-vsai').onclick      = () => this._startGame(1);
        document.getElementById('btn-vsai-hard').onclick = () => this._startGame(2);
        document.getElementById('btn-practice').onclick  = () => this._startGame(0);
        document.getElementById('btn-menu').onclick      = () => location.reload();
    }

    _startGame(diff) {
        document.getElementById('menu').style.display       = 'none';
        document.getElementById('over').style.display       = 'none';
        document.getElementById('goal-flash').style.display = 'none';
        document.getElementById('hud').style.display        = 'flex';

        // Replace AI with correct difficulty
        if (this.ai) {
            this.scene.remove(this.ai.mesh);
            this.scene.remove(this.ai.light);
        }
        this.vsAI = diff > 0;
        if (this.vsAI) {
            this.ai = new AIBot(this.scene, 1, diff);
        }

        this.score    = [0, 0];
        this.timeLeft = GAME_DURATION;
        this.goalTimer = 0;

        this.player.reset(-42);
        this.ball.reset();
        this.ball.kickoff();
        if (this.vsAI) this.ai.reset();
        this._resetBoostPads();

        this.state = STATE.PLAYING;

        document.getElementById('click-to-play').style.display = 'flex';
        document.getElementById('gameCanvas').requestPointerLock();
    }

    // ─── Main loop ────────────────────────────────────────────────────────────
    _loop(ts) {
        const dt = Math.min((ts - this._last) / 1000, 0.05);
        this._last = ts;

        this._update(dt);
        this.renderer.render(this.scene, this.camera);
        this.input.flush();
        requestAnimationFrame(t => this._loop(t));
    }

    // ─── Update ───────────────────────────────────────────────────────────────
    _update(dt) {
        if (this.state === STATE.MENU || this.state === STATE.OVER) return;

        if (this.state === STATE.GOAL) {
            this.goalTimer -= dt;
            if (this.goalTimer <= 0) this._resetAfterGoal();
            return;
        }

        // Timer
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            if (this.score[0] !== this.score[1]) {
                this._endGame();
                return;
            }
            // Tie → overtime continues
        }

        // Player (only when pointer locked)
        if (this.input.isPointerLocked) {
            this.player.update(dt, this.input);
        } else {
            // Still consume mouse to avoid huge jump on re-lock
            this.input.consumeMouse();
        }

        this.ball.update(dt);
        if (this.vsAI) this.ai.update(dt, this.ball, this.player.pos);

        this._updateBoostPads(dt);
        this._collideBall(this.player.pos, this.player.vel, 1.0);
        if (this.vsAI) this._collideBall(this.ai.pos, this.ai.vel, 1.0);

        // Goal check
        const scored = this.ball.checkGoal();
        if (scored !== -1) {
            // scored=0 → ball in blue (negative Z) goal → orange team (1) scores
            // scored=1 → ball in orange (positive Z) goal → blue team (0) scores
            this._onGoal(scored === 0 ? 1 : 0);
        }

        this._updateHUD();
    }

    // ─── Ball–entity collision ────────────────────────────────────────────────
    _collideBall(entityPos, entityVel, entityRadius) {
        const minDist = BC.radius + entityRadius;

        // Compare ball centre vs entity body centre (slightly below eye)
        const cx = entityPos.x;
        const cy = entityPos.y - PC.centerOffset;
        const cz = entityPos.z;

        const dx = this.ball.pos.x - cx;
        const dy = this.ball.pos.y - cy;
        const dz = this.ball.pos.z - cz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (dist >= minDist || dist < 0.001) return;

        // Separate
        const nx = dx / dist, ny = dy / dist, nz = dz / dist;
        const overlap = minDist - dist;
        this.ball.pos.x += nx * overlap * 0.85;
        this.ball.pos.y += ny * overlap * 0.85;
        this.ball.pos.z += nz * overlap * 0.85;

        // Impulse transfer
        const relVx = this.ball.vel.x - entityVel.x;
        const relVy = this.ball.vel.y - entityVel.y;
        const relVz = this.ball.vel.z - entityVel.z;
        const relVn = relVx * nx + relVy * ny + relVz * nz;

        if (relVn >= 0) return;

        const e = 0.62;
        const j = -(1 + e) * relVn;
        this.ball.vel.x += j * nx;
        this.ball.vel.y += j * ny;
        this.ball.vel.z += j * nz;
    }

    // ─── Boost pads ───────────────────────────────────────────────────────────
    _initBoostPads() {
        this._boostPadStates = BOOST_PADS.map(p => ({ ...p, active: true, cd: 0 }));
        this._boostPadMeshes = [];
        this._boostPadLights = [];

        for (const pad of BOOST_PADS) {
            const geo = new THREE.CylinderGeometry(pad.r, pad.r, 0.28, 28);
            const col = pad.large ? COL.padLarge : COL.padSmall;
            const mat = new THREE.MeshStandardMaterial({
                color:             col,
                emissive:          new THREE.Color(col),
                emissiveIntensity: 0.65,
                roughness:         0.3,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(pad.x, 0.14, pad.z);
            this.scene.add(mesh);
            this._boostPadMeshes.push(mesh);

            const light = new THREE.PointLight(col, 1.6, 7);
            light.position.set(pad.x, 0.8, pad.z);
            this.scene.add(light);
            this._boostPadLights.push(light);
        }
    }

    _resetBoostPads() {
        for (let i = 0; i < this._boostPadStates.length; i++) {
            this._boostPadStates[i].active = true;
            this._boostPadStates[i].cd     = 0;
            this._boostPadMeshes[i].visible = true;
            this._boostPadLights[i].visible = true;
        }
    }

    _updateBoostPads(dt) {
        const t = performance.now() / 1000;

        for (let i = 0; i < this._boostPadStates.length; i++) {
            const pad  = this._boostPadStates[i];
            const mesh = this._boostPadMeshes[i];
            const lgt  = this._boostPadLights[i];

            if (!pad.active) {
                pad.cd -= dt;
                if (pad.cd <= 0) {
                    pad.active   = true;
                    mesh.visible = true;
                    lgt.visible  = true;
                }
                continue;
            }

            // Pulse animation
            mesh.rotation.y  = t * 1.2;
            mesh.position.y  = 0.14 + Math.sin(t * 2.5 + pad.x * 0.1) * 0.08;

            // Player pickup
            const dx = this.player.pos.x - pad.x;
            const dz = this.player.pos.z - pad.z;
            if (Math.sqrt(dx * dx + dz * dz) < pad.r + PC.radius) {
                this.player.boost = Math.min(PC.boostMax, this.player.boost + pad.amount);
                pad.active   = false;
                pad.cd       = pad.respawn;
                mesh.visible = false;
                lgt.visible  = false;
            }
        }
    }

    // ─── Goal ─────────────────────────────────────────────────────────────────
    _onGoal(scorerTeam) {
        this.score[scorerTeam]++;
        document.exitPointerLock();

        const teamName = scorerTeam === 0 ? 'BLUE' : 'ORANGE';
        const flash    = document.getElementById('goal-flash');
        flash.querySelector('.goal-team').textContent = teamName + ' SCORES!';
        flash.style.borderColor = scorerTeam === 0 ? '#60d4ff' : '#ff9944';
        flash.style.display = 'flex';

        this.state     = STATE.GOAL;
        this.goalTimer = 2.6;
    }

    _resetAfterGoal() {
        document.getElementById('goal-flash').style.display = 'none';
        this.player.reset(-42);
        this.ball.reset();
        this.ball.kickoff();
        if (this.vsAI) this.ai.reset();

        this.state = STATE.PLAYING;
        document.getElementById('click-to-play').style.display = 'flex';
        document.getElementById('gameCanvas').requestPointerLock();
    }

    _endGame() {
        this.state = STATE.OVER;
        document.exitPointerLock();

        const winner = this.score[0] > this.score[1] ? 'BLUE' : 'ORANGE';
        const over   = document.getElementById('over');
        over.querySelector('.winner-text').textContent  = winner + ' WINS!';
        over.querySelector('.final-score').textContent  = this.score[0] + ' – ' + this.score[1];
        over.style.borderColor = winner === 'BLUE' ? '#60d4ff' : '#ff9944';
        over.style.display = 'flex';
    }

    // ─── HUD ──────────────────────────────────────────────────────────────────
    _updateHUD() {
        document.getElementById('score-blue').textContent   = this.score[0];
        document.getElementById('score-orange').textContent = this.score[1];

        const m = Math.floor(this.timeLeft / 60);
        const s = Math.floor(this.timeLeft % 60);
        const tEl = document.getElementById('timer');
        tEl.textContent = this.timeLeft > 0
            ? m + ':' + String(s).padStart(2, '0')
            : 'OVERTIME';

        // Boost bar
        const frac = this.player.boost / PC.boostMax;
        document.getElementById('boost-fill').style.width = (frac * 100).toFixed(1) + '%';
        document.getElementById('boost-val').textContent  = Math.floor(this.player.boost);

        // Click-to-play hint visibility
        const ctpEl = document.getElementById('click-to-play');
        if (this.input.isPointerLocked && ctpEl.style.display !== 'none') {
            ctpEl.style.display = 'none';
        }
    }

    // ─── Resize ───────────────────────────────────────────────────────────────
    _onResize() {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
    }
}

// Boot
new Game();
