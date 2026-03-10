import * as THREE from 'three';
import { ARENA, GOAL, COL } from './constants.js';

/**
 * Builds all static Three.js scene geometry and lighting:
 *   - Checkerboard floor
 *   - Side walls (left & right)
 *   - End walls with goal-mouth cutouts
 *   - Transparent goal boxes (blue / orange)
 *   - Goal posts & crossbars
 *   - Ceiling
 *   - Floor line markings
 *   - Stadium lighting
 */
export function buildArena(scene) {
    _buildFloor(scene);
    _buildCeiling(scene);
    _buildSideWalls(scene);
    _buildEndWall(scene, -1);  // Blue end (negative Z)
    _buildEndWall(scene, +1);  // Orange end (positive Z)
    _buildGoal(scene, -1);
    _buildGoal(scene, +1);
    _buildFloorLines(scene);
    _buildLights(scene);
}

// ─── Floor ────────────────────────────────────────────────────────────────────
function _buildFloor(scene) {
    const cols = 8, rows = 12;
    const tileW = (ARENA.halfWidth  * 2) / cols;
    const tileH = (ARENA.halfLength * 2) / rows;

    const vertices = [], colors = [], indices = [];
    let vi = 0;

    const c0 = new THREE.Color(COL.floor);
    const c1 = new THREE.Color(COL.floorAlt);

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x0 = -ARENA.halfWidth  + c * tileW;
            const z0 = -ARENA.halfLength + r * tileH;
            const col = (r + c) % 2 === 0 ? c0 : c1;

            vertices.push(x0,        0, z0,
                          x0 + tileW, 0, z0,
                          x0 + tileW, 0, z0 + tileH,
                          x0,        0, z0 + tileH);

            for (let i = 0; i < 4; i++) colors.push(col.r, col.g, col.b);
            indices.push(vi, vi+1, vi+2, vi, vi+2, vi+3);
            vi += 4;
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color',    new THREE.Float32BufferAttribute(colors,   3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness:    0.95,
        metalness:    0.04,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
}

// ─── Ceiling ─────────────────────────────────────────────────────────────────
function _buildCeiling(scene) {
    const geo = new THREE.PlaneGeometry(ARENA.halfWidth * 2, ARENA.halfLength * 2);
    const mat = new THREE.MeshStandardMaterial({ color: COL.ceiling, roughness: 1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = ARENA.height;
    scene.add(mesh);
}

// ─── Side walls ───────────────────────────────────────────────────────────────
function _buildSideWalls(scene) {
    const wallMat = new THREE.MeshStandardMaterial({
        color:    COL.wall,
        roughness: 0.88,
        metalness: 0.18,
    });
    const h = ARENA.height, hl = ARENA.halfLength * 2;

    // Left wall
    const left = new THREE.Mesh(new THREE.BoxGeometry(1, h, hl + 2), wallMat);
    left.position.set(-ARENA.halfWidth - 0.5, h / 2, 0);
    scene.add(left);

    // Right wall
    const right = new THREE.Mesh(new THREE.BoxGeometry(1, h, hl + 2), wallMat);
    right.position.set(ARENA.halfWidth + 0.5, h / 2, 0);
    scene.add(right);
}

// ─── End wall with goal-mouth cutout (assembled from 3 boxes) ────────────────
function _buildEndWall(scene, side) {
    const wallMat = new THREE.MeshStandardMaterial({
        color:    COL.wall,
        roughness: 0.88,
        metalness: 0.18,
    });

    const z   = (ARENA.halfLength + 0.5) * side;
    const hw  = ARENA.halfWidth;
    const gh  = GOAL.height;
    const gw  = GOAL.halfWidth;
    const aH  = ARENA.height;
    const sideW = hw - gw;

    // Left section
    const lm = new THREE.Mesh(new THREE.BoxGeometry(sideW, aH, 1), wallMat);
    lm.position.set(-(gw + sideW * 0.5), aH * 0.5, z);
    scene.add(lm);

    // Right section
    const rm = new THREE.Mesh(new THREE.BoxGeometry(sideW, aH, 1), wallMat);
    rm.position.set(gw + sideW * 0.5, aH * 0.5, z);
    scene.add(rm);

    // Top section (above goal opening)
    const tm = new THREE.Mesh(new THREE.BoxGeometry(gw * 2, aH - gh, 1), wallMat);
    tm.position.set(0, gh + (aH - gh) * 0.5, z);
    scene.add(tm);
}

// ─── Goal structure ───────────────────────────────────────────────────────────
function _buildGoal(scene, side) {
    const baseZ  = ARENA.halfLength * side;
    const depth  = GOAL.depth;
    const hw     = GOAL.halfWidth;
    const gh     = GOAL.height;
    const teamColor = side < 0 ? COL.goalBlue : COL.goalOrange;

    // Semi-transparent net planes
    const netMat = new THREE.MeshStandardMaterial({
        color:       teamColor,
        transparent: true,
        opacity:     0.22,
        side:        THREE.DoubleSide,
        depthWrite:  false,
    });

    // Back wall
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, gh), netMat);
    bk.position.set(0, gh * 0.5, baseZ + depth * side);
    if (side > 0) bk.rotation.y = Math.PI;
    scene.add(bk);

    // Left & right net sides
    const sL = new THREE.Mesh(new THREE.PlaneGeometry(depth, gh), netMat.clone());
    sL.position.set(-hw, gh * 0.5, baseZ + (depth * 0.5) * side);
    sL.rotation.y = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    scene.add(sL);

    const sR = new THREE.Mesh(new THREE.PlaneGeometry(depth, gh), netMat.clone());
    sR.position.set(hw, gh * 0.5, baseZ + (depth * 0.5) * side);
    sR.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    scene.add(sR);

    // Top net
    const top = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, depth), netMat.clone());
    top.rotation.x = Math.PI * 0.5;
    top.position.set(0, gh, baseZ + (depth * 0.5) * side);
    scene.add(top);

    // Goal posts (glowing cylinders)
    const postMat = new THREE.MeshStandardMaterial({
        color:             teamColor,
        emissive:          new THREE.Color(teamColor),
        emissiveIntensity: 0.9,
        roughness:         0.2,
        metalness:         0.6,
    });

    const postGeo = new THREE.CylinderGeometry(0.28, 0.28, gh, 8);

    const pL = new THREE.Mesh(postGeo, postMat);
    pL.position.set(-hw, gh * 0.5, baseZ);
    scene.add(pL);

    const pR = new THREE.Mesh(postGeo, postMat);
    pR.position.set(hw, gh * 0.5, baseZ);
    scene.add(pR);

    // Crossbar
    const cbGeo = new THREE.CylinderGeometry(0.28, 0.28, hw * 2, 8);
    cbGeo.rotateZ(Math.PI * 0.5);
    const cb = new THREE.Mesh(cbGeo, postMat);
    cb.position.set(0, gh, baseZ);
    scene.add(cb);

    // Goal back-light
    const gLight = new THREE.PointLight(teamColor, 2.5, 28);
    gLight.position.set(0, gh * 0.5, baseZ + depth * side * 0.6);
    scene.add(gLight);
}

// ─── Floor line markings ──────────────────────────────────────────────────────
function _buildFloorLines(scene) {
    const lineMat = new THREE.LineBasicMaterial({
        color:       0xffffff,
        transparent: true,
        opacity:     0.22,
    });

    function addLine(points) {
        const geo = new THREE.BufferGeometry().setFromPoints(
            points.map(([x, z]) => new THREE.Vector3(x, 0.02, z))
        );
        scene.add(new THREE.Line(geo, lineMat));
    }

    // Centre line
    addLine([[ 0, -ARENA.halfLength], [0, ARENA.halfLength]]);

    // Centre circle
    const cPts = [];
    for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        cPts.push([Math.cos(a) * 14, Math.sin(a) * 14]);
    }
    addLine(cPts);

    // Blue penalty arc
    const arcPts0 = [];
    for (let i = 0; i <= 32; i++) {
        const a = -Math.PI * 0.5 + (i / 32) * Math.PI;
        arcPts0.push([Math.cos(a) * 22, -ARENA.halfLength + 22 + Math.sin(a) * 22]);
    }
    addLine(arcPts0);

    // Orange penalty arc
    const arcPts1 = [];
    for (let i = 0; i <= 32; i++) {
        const a = Math.PI * 0.5 + (i / 32) * Math.PI;
        arcPts1.push([Math.cos(a) * 22, ARENA.halfLength - 22 + Math.sin(a) * 22]);
    }
    addLine(arcPts1);
}

// ─── Lighting ─────────────────────────────────────────────────────────────────
function _buildLights(scene) {
    // Ambient
    scene.add(new THREE.AmbientLight(0x1a2030, 2.2));

    // Key directional (casts shadows)
    const sun = new THREE.DirectionalLight(0xfff5e0, 1.8);
    sun.position.set(30, 60, 20);
    sun.castShadow = true;
    sun.shadow.camera.left   = -120;
    sun.shadow.camera.right  =  120;
    sun.shadow.camera.top    =  120;
    sun.shadow.camera.bottom = -120;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.001;
    scene.add(sun);

    // Stadium floodlights
    const floodPositions = [
        [-50, 36, -60], [50, 36, -60],
        [-50, 36,   0], [50, 36,   0],
        [-50, 36,  60], [50, 36,  60],
    ];
    for (const [x, y, z] of floodPositions) {
        const fl = new THREE.PointLight(0xfff8e8, 1.4, 100, 1.2);
        fl.position.set(x, y, z);
        scene.add(fl);
    }
}
