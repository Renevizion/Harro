/**
 * Tracks keyboard state and exposes named action queries so game
 * objects don't have to know which physical keys do what.
 */
export class Input {
    constructor() {
        this._held = new Set();
        this._justPressed = new Set();
        this._justReleased = new Set();

        window.addEventListener('keydown', e => {
            if (!this._held.has(e.code)) {
                this._justPressed.add(e.code);
            }
            this._held.add(e.code);
            // prevent arrow-key scrolling
            if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
                e.preventDefault();
            }
        });
        window.addEventListener('keyup', e => {
            this._held.delete(e.code);
            this._justReleased.add(e.code);
        });
    }

    /** Call once per frame AFTER reading state. */
    flush() {
        this._justPressed.clear();
        this._justReleased.clear();
    }

    held(code)         { return this._held.has(code); }
    justPressed(code)  { return this._justPressed.has(code); }

    // ── Player 1 (WASD / Shift / Space) ──────────────────────────────────────
    get p1Up()    { return this.held('KeyW'); }
    get p1Down()  { return this.held('KeyS'); }
    get p1Left()  { return this.held('KeyA'); }
    get p1Right() { return this.held('KeyD'); }
    get p1Boost() { return this.held('ShiftLeft') || this.held('ShiftRight'); }
    get p1Dash()  { return this.justPressed('Space'); }

    // ── Player 2 (Arrow keys / Ctrl / Enter) ─────────────────────────────────
    get p2Up()    { return this.held('ArrowUp'); }
    get p2Down()  { return this.held('ArrowDown'); }
    get p2Left()  { return this.held('ArrowLeft'); }
    get p2Right() { return this.held('ArrowRight'); }
    get p2Boost() { return this.held('ControlLeft') || this.held('ControlRight'); }
    get p2Dash()  { return this.justPressed('Enter') || this.justPressed('NumpadEnter'); }

    // ── P1 directional vector ─────────────────────────────────────────────────
    get p1Dir() {
        let x = 0, y = 0;
        if (this.held('KeyW')) y -= 1;
        if (this.held('KeyS')) y += 1;
        if (this.held('KeyA')) x -= 1;
        if (this.held('KeyD')) x += 1;
        const len = Math.hypot(x, y);
        return len > 0 ? { x: x / len, y: y / len } : null;
    }

    // ── P2 directional vector ─────────────────────────────────────────────────
    get p2Dir() {
        let x = 0, y = 0;
        if (this.held('ArrowUp'))    y -= 1;
        if (this.held('ArrowDown'))  y += 1;
        if (this.held('ArrowLeft'))  x -= 1;
        if (this.held('ArrowRight')) x += 1;
        const len = Math.hypot(x, y);
        return len > 0 ? { x: x / len, y: y / len } : null;
    }
}
