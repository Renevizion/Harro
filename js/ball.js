import * as THREE from 'three';
import { BALL as BC, ARENA, GOAL } from './constants.js';

/**
 * The soccer ball — a Three.js sphere with custom gravity, drag,
 * wall/ceiling/floor bouncing, and goal-line detection.
 */
export class Ball {
    constructor(scene) {
        this.pos = new THREE.Vector3();
        this.vel = new THREE.Vector3();

        // ── visual mesh ────────────────────────────────────────────────────────
        const geo = new THREE.SphereGeometry(BC.radius, 32, 32);
        const mat = new THREE.MeshStandardMaterial({
            color:             0xffffff,
            roughness:         0.25,
            metalness:         0.05,
            emissive:          new THREE.Color(0x333333),
            emissiveIntensity: 0.4,
        });
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.castShadow    = true;
        this.mesh.receiveShadow = false;
        scene.add(this.mesh);

        // Soft point light that trails the ball — pulses with speed
        this.light = new THREE.PointLight(0xffffff, 0, 20);
        scene.add(this.light);

        // Shadow blob on the floor
        const shadowGeo = new THREE.CircleGeometry(BC.radius * 0.9, 20);
        const shadowMat = new THREE.MeshBasicMaterial({
            color:       0x000000,
            transparent: true,
            opacity:     0.35,
            depthWrite:  false,
        });
        this.shadowBlob = new THREE.Mesh(shadowGeo, shadowMat);
        this.shadowBlob.rotation.x = -Math.PI / 2;
        this.shadowBlob.position.y = 0.02;
        scene.add(this.shadowBlob);

        this.reset();
    }

    reset() {
        this.pos.set(0, BC.radius + 0.05, 0);
        this.vel.set(0, 0, 0);
        this._sync();
    }

    kickoff() {
        const side  = Math.random() < 0.5 ? 1 : -1;
        const angle = (Math.random() - 0.5) * 0.5;
        this.vel.set(
            Math.sin(angle) * 14 * side,
            4,
            Math.cos(angle) * 28 * side,
        );
    }

    update(dt) {
        // Gravity
        this.vel.y += BC.gravity * dt;

        // Drag
        this.vel.multiplyScalar(Math.pow(BC.drag, dt * 60));
        this.vel.clampLength(0, BC.maxSpeed);

        // Integrate
        this.pos.addScaledVector(this.vel, dt);

        // Visual spin
        const sp = this.vel.length();
        this.mesh.rotation.x += this.vel.z * 0.28 * dt;
        this.mesh.rotation.z -= this.vel.x * 0.28 * dt;

        this._wallCollide();
        this._sync();
    }

    _wallCollide() {
        const r    = BC.radius;
        const rest = BC.restitution;

        // Floor
        if (this.pos.y < r) {
            this.pos.y = r;
            if (this.vel.y < 0) this.vel.y = -this.vel.y * rest;
            this.vel.x *= 0.97;
            this.vel.z *= 0.97;
        }

        // Ceiling
        if (this.pos.y > ARENA.height - r) {
            this.pos.y = ARENA.height - r;
            if (this.vel.y > 0) this.vel.y = -this.vel.y * rest;
        }

        // Side walls (X)
        const hw = ARENA.halfWidth - r;
        if (this.pos.x < -hw) { this.pos.x = -hw; if (this.vel.x < 0) this.vel.x = -this.vel.x * rest; }
        if (this.pos.x >  hw) { this.pos.x =  hw; if (this.vel.x > 0) this.vel.x = -this.vel.x * rest; }

        // End walls (Z) — with goal-mouth cutout
        const hl      = ARENA.halfLength - r;
        const inGoalX = Math.abs(this.pos.x) < GOAL.halfWidth;
        const inGoalY = this.pos.y           < GOAL.height;

        if (this.pos.z < -hl) {
            if (!(inGoalX && inGoalY)) {
                this.pos.z = -hl;
                if (this.vel.z < 0) this.vel.z = -this.vel.z * rest;
            }
        }
        if (this.pos.z > hl) {
            if (!(inGoalX && inGoalY)) {
                this.pos.z = hl;
                if (this.vel.z > 0) this.vel.z = -this.vel.z * rest;
            }
        }

        // Goal back walls
        const goalBackZ = ARENA.halfLength + GOAL.depth - r;
        if (this.pos.z < -goalBackZ) { this.pos.z = -goalBackZ; if (this.vel.z < 0) this.vel.z = -this.vel.z * rest; }
        if (this.pos.z >  goalBackZ) { this.pos.z =  goalBackZ; if (this.vel.z > 0) this.vel.z = -this.vel.z * rest; }
    }

    /**
     * Returns:
     *   0  – ball entered the BLUE goal (negative-Z end)   → orange scores
     *   1  – ball entered the ORANGE goal (positive-Z end) → blue scores
     *  -1  – no goal
     */
    checkGoal() {
        const inGoalX = Math.abs(this.pos.x) < GOAL.halfWidth;
        const inGoalY = this.pos.y           < GOAL.height;
        if (!inGoalX || !inGoalY) return -1;
        if (this.pos.z < -ARENA.halfLength) return 0;
        if (this.pos.z >  ARENA.halfLength) return 1;
        return -1;
    }

    _sync() {
        this.mesh.position.copy(this.pos);

        // Trailing light intensity scales with speed
        const sp = this.vel.length();
        this.light.position.copy(this.pos);
        this.light.intensity = Math.min(3, sp / 20);

        // Shadow blob fades as ball rises
        const h = Math.max(0, this.pos.y - BC.radius);
        this.shadowBlob.material.opacity = Math.max(0, 0.35 * (1 - h / 18));
        this.shadowBlob.position.x = this.pos.x;
        this.shadowBlob.position.z = this.pos.z;
    }
}

