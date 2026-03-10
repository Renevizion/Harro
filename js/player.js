import * as THREE from 'three';
import { PLAYER as PC, ARENA } from './constants.js';

/**
 * First-person player controller.
 *
 * Physics model:
 *   - Ground movement: instant velocity set from WASD
 *   - Air movement: reduced control strafing
 *   - Gravity pulls player down unless grounded
 *   - Jump: upward impulse when grounded (Space)
 *   - Aerial flip: a second Space press in the air adds a forward burst
 *   - Boost: multiplies speed; drains fuel; FOV widens
 *   - Wall clamp: player cannot leave arena bounds
 *
 * The camera is managed externally (created in game.js) and stored here
 * so player.update() can update its position + rotation each frame.
 */
export class Player {
    constructor() {
        // World-space position of the eye (camera pivot)
        this.pos  = new THREE.Vector3(0, PC.eyeHeight, -40);
        this.vel  = new THREE.Vector3();

        // Look angles — start facing down the field (positive Z toward orange goal)
        this.yaw   = Math.PI;  // face +Z direction when spawned at z=-42
        this.pitch = 0;

        // State
        this.isGrounded = true;
        this.hasDash    = false;  // one aerial flip per jump
        this.boost      = PC.boostMax;
        this.isBoosting = false;

        this.camera = null; // set by game.js via setCamera()
    }

    setCamera(cam) { this.camera = cam; }

    update(dt, input) {
        // ── Mouse look ────────────────────────────────────────────────────────
        const { dx, dy } = input.consumeMouse();
        this.yaw   -= dx * 0.002;
        this.pitch  = Math.max(-1.55, Math.min(1.55, this.pitch - dy * 0.002));

        // ── Movement direction (yaw only — no pitch-tilt while walking) ───────
        const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
        const fwdX = -sinY, fwdZ = -cosY;
        const rtX  =  cosY, rtZ  = -sinY;

        let mx = 0, mz = 0;
        if (input.forward)  { mx += fwdX; mz += fwdZ; }
        if (input.backward) { mx -= fwdX; mz -= fwdZ; }
        if (input.left)     { mx -= rtX;  mz -= rtZ;  }
        if (input.right)    { mx += rtX;  mz += rtZ;  }
        const mlen = Math.sqrt(mx * mx + mz * mz);
        if (mlen > 0) { mx /= mlen; mz /= mlen; }

        // ── Boost ─────────────────────────────────────────────────────────────
        const boosting = input.boost && this.boost > 0;
        this.isBoosting = boosting;
        if (boosting) this.boost = Math.max(0, this.boost - PC.boostDrain * dt);
        else          this.boost = Math.min(PC.boostMax,   this.boost + PC.boostRegen * dt);

        const speed = boosting ? PC.moveSpeed * PC.boostMult : PC.moveSpeed;

        // ── Apply horizontal velocity ─────────────────────────────────────────
        if (this.isGrounded) {
            this.vel.x = mx * speed;
            this.vel.z = mz * speed;
        } else {
            this.vel.x += mx * speed * PC.airControl * dt * 10;
            this.vel.z += mz * speed * PC.airControl * dt * 10;
            const hspd = Math.sqrt(this.vel.x * this.vel.x + this.vel.z * this.vel.z);
            const maxH = speed * 1.3;
            if (hspd > maxH) {
                this.vel.x = (this.vel.x / hspd) * maxH;
                this.vel.z = (this.vel.z / hspd) * maxH;
            }
        }

        // ── Jump / aerial flip ────────────────────────────────────────────────
        if (input.jump) {
            if (this.isGrounded) {
                this.vel.y      = PC.jumpForce;
                this.isGrounded = false;
                this.hasDash    = true;
            } else if (this.hasDash) {
                // Aerial flip — burst in movement direction (or forward if idle)
                const flipX = mlen > 0 ? mx : fwdX;
                const flipZ = mlen > 0 ? mz : fwdZ;
                this.vel.x  += flipX * PC.dashForce;
                this.vel.z  += flipZ * PC.dashForce;
                this.vel.y   = PC.jumpForce * 0.45;
                this.hasDash = false;
            }
        }

        // ── Gravity ───────────────────────────────────────────────────────────
        if (!this.isGrounded) this.vel.y += PC.gravity * dt;

        // ── Integrate ─────────────────────────────────────────────────────────
        this.pos.addScaledVector(this.vel, dt);

        // ── Ground collision ──────────────────────────────────────────────────
        if (this.pos.y <= PC.eyeHeight) {
            this.pos.y      = PC.eyeHeight;
            if (this.vel.y < 0) this.vel.y = 0;
            this.isGrounded = true;
        }

        // ── Ceiling ───────────────────────────────────────────────────────────
        const ceilY = ARENA.height - 0.5;
        if (this.pos.y > ceilY) { this.pos.y = ceilY; if (this.vel.y > 0) this.vel.y = 0; }

        // ── Wall clamp ────────────────────────────────────────────────────────
        const hw = ARENA.halfWidth  - PC.radius;
        const hl = ARENA.halfLength - PC.radius;
        if (this.pos.x < -hw) { this.pos.x = -hw; this.vel.x = 0; }
        if (this.pos.x >  hw) { this.pos.x =  hw; this.vel.x = 0; }
        if (this.pos.z < -hl) { this.pos.z = -hl; this.vel.z = 0; }
        if (this.pos.z >  hl) { this.pos.z =  hl; this.vel.z = 0; }

        // ── Update camera ─────────────────────────────────────────────────────
        if (this.camera) {
            this.camera.position.copy(this.pos);
            this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

            // Dynamic FOV: widens while boosting
            const targetFov = boosting ? PC.fovBoost : PC.fovNormal;
            this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
            this.camera.updateProjectionMatrix();
        }
    }

    reset(spawnZ = -42) {
        this.pos.set(0, PC.eyeHeight, spawnZ);
        this.vel.set(0, 0, 0);
        // Spawn facing the opposite end (toward positive Z when at negative Z end)
        this.yaw        = spawnZ < 0 ? Math.PI : 0;
        this.pitch      = 0;
        this.boost      = PC.boostMax;
        this.isGrounded = true;
        this.hasDash    = false;
        this.isBoosting = false;
        if (this.camera) {
            this.camera.position.copy(this.pos);
            this.camera.rotation.set(0, this.yaw, 0, 'YXZ');
            this.camera.fov = PC.fovNormal;
            this.camera.updateProjectionMatrix();
        }
    }
}
