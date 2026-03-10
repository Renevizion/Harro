import * as THREE from 'three';
import { PLAYER as PC, BALL as BC, ARENA } from './constants.js';

/**
 * AI opponent — visible as a coloured capsule mesh.
 *
 * Difficulty:
 *   1 = medium  (slower reactions, no prediction)
 *   2 = hard    (faster reactions, ball prediction, better aim)
 */
export class AIBot {
    constructor(scene, team = 1, difficulty = 1) {
        this.team       = team;
        this.difficulty = difficulty;

        const spawnZ = team === 0 ? -42 : 42;
        this.pos        = new THREE.Vector3(0, PC.eyeHeight, spawnZ);
        this.vel        = new THREE.Vector3();
        this.isGrounded = true;

        this._state      = 'chase';
        this._stateTimer = 0;
        this._target     = new THREE.Vector3();

        // ── Visual capsule mesh ────────────────────────────────────────────────
        // CapsuleGeometry(radius, length, capSegments, radialSegments)
        const capRadius = PC.radius * 0.85;
        const capLen    = PC.height - capRadius * 2;
        const geo = new THREE.CapsuleGeometry(capRadius, Math.max(0.1, capLen), 4, 8);
        const teamCol = team === 0 ? 0x3aafe0 : 0xe07030;
        const mat = new THREE.MeshStandardMaterial({
            color:             teamCol,
            emissive:          new THREE.Color(teamCol),
            emissiveIntensity: 0.35,
            roughness:         0.4,
        });
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.castShadow = true;
        scene.add(this.mesh);

        // Glow light so player can spot the AI across the arena
        this.light = new THREE.PointLight(teamCol, 1.8, 12);
        scene.add(this.light);
    }

    update(dt, ball, playerPos) {
        this._stateTimer -= dt;

        // Periodically re-evaluate state
        if (this._stateTimer <= 0) {
            this._stateTimer = this.difficulty >= 2 ? 0.08 : 0.20;
            this._pickState(ball, playerPos);
        }

        this._steerToTarget(dt, ball);
        this._physics(dt);
        this._syncMesh();
    }

    _pickState(ball, playerPos) {
        const ownGoalZ  = this.team === 0 ? -ARENA.halfLength : ARENA.halfLength;
        const meToBall  = this.pos.distanceTo(ball.pos);
        const ballToOwn = Math.abs(ball.pos.z - ownGoalZ);

        if (ballToOwn < 38) {
            this._state = 'defend';
        } else if (meToBall < 22) {
            this._state = 'attack';
        } else {
            this._state = 'chase';
        }

        const predTime = this.difficulty >= 2 ? 0.5 : 0.18;
        const pred = ball.pos.clone().addScaledVector(ball.vel, predTime);

        const atkGoalZ = this.team === 0 ? ARENA.halfLength : -ARENA.halfLength;

        if (this._state === 'chase') {
            this._target.copy(pred);
        } else if (this._state === 'attack') {
            // Approach ball from the side opposite the attack goal
            const toGoal = new THREE.Vector3(0, 0, atkGoalZ - pred.z).normalize();
            this._target.copy(pred).addScaledVector(toGoal, -(BC.radius + PC.radius + 1.5));
        } else {
            // Defend: get between ball and own goal, slightly to the goal side
            this._target.set(
                pred.x * 0.4,
                PC.eyeHeight,
                ownGoalZ * 0.55 + pred.z * 0.45,
            );
        }
        this._target.y = PC.eyeHeight;
    }

    _steerToTarget(dt, ball) {
        const toTarget = new THREE.Vector3().subVectors(this._target, this.pos);
        toTarget.y = 0;
        const dist = toTarget.length();

        if (dist < 1.5) {
            if (this.isGrounded) { this.vel.x *= 0.6; this.vel.z *= 0.6; }
            return;
        }

        toTarget.normalize();
        const speed = PC.moveSpeed * (this.difficulty >= 2 ? 1.12 : 0.92);

        if (this.isGrounded) {
            this.vel.x = toTarget.x * speed;
            this.vel.z = toTarget.z * speed;
        } else {
            this.vel.x += toTarget.x * speed * 0.25 * dt * 20;
            this.vel.z += toTarget.z * speed * 0.25 * dt * 20;
        }

        // Jitter for easy mode
        if (this.difficulty === 1 && Math.random() < 0.08) {
            this.vel.x += (Math.random() - 0.5) * 5;
            this.vel.z += (Math.random() - 0.5) * 5;
        }

        // Jump to intercept aerial balls
        if (this.isGrounded && ball.pos.y > 7 && this.pos.distanceTo(ball.pos) < 20) {
            if (Math.random() < (this.difficulty >= 2 ? 0.5 : 0.2)) {
                this.vel.y      = PC.jumpForce;
                this.isGrounded = false;
            }
        }
    }

    _physics(dt) {
        if (!this.isGrounded) this.vel.y += PC.gravity * dt;

        this.pos.addScaledVector(this.vel, dt);

        if (this.pos.y <= PC.eyeHeight) {
            this.pos.y = PC.eyeHeight;
            if (this.vel.y < 0) this.vel.y = 0;
            this.isGrounded = true;
        }

        const hw = ARENA.halfWidth  - PC.radius;
        const hl = ARENA.halfLength - PC.radius;
        if (this.pos.x < -hw) { this.pos.x = -hw; this.vel.x = 0; }
        if (this.pos.x >  hw) { this.pos.x =  hw; this.vel.x = 0; }
        if (this.pos.z < -hl) { this.pos.z = -hl; this.vel.z = 0; }
        if (this.pos.z >  hl) { this.pos.z =  hl; this.vel.z = 0; }
    }

    _syncMesh() {
        // Mesh origin is at centre of capsule; player.pos is at eye level
        const meshY = this.pos.y - PC.eyeHeight + PC.height * 0.5;
        this.mesh.position.set(this.pos.x, meshY, this.pos.z);
        this.light.position.set(this.pos.x, this.pos.y + 0.5, this.pos.z);
    }

    reset() {
        const spawnZ = this.team === 0 ? -42 : 42;
        this.pos.set(0, PC.eyeHeight, spawnZ);
        this.vel.set(0, 0, 0);
        this.isGrounded = true;
    }
}
