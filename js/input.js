/**
 * Keyboard + Pointer Lock mouse-look input handler for the 3-D game.
 * Keyboard state is tracked continuously; mouse delta is accumulated
 * and consumed once per frame via consumeMouse().
 */
export class Input {
    constructor() {
        this._held        = new Set();
        this._justPressed = new Set();
        this.mouseDx = 0;
        this.mouseDy = 0;
        this.isPointerLocked = false;

        window.addEventListener('keydown', e => {
            if (!this._held.has(e.code)) this._justPressed.add(e.code);
            this._held.add(e.code);
            if (e.code === 'Space') e.preventDefault();
        });

        window.addEventListener('keyup', e => this._held.delete(e.code));

        document.addEventListener('mousemove', e => {
            if (this.isPointerLocked) {
                this.mouseDx += e.movementX;
                this.mouseDy += e.movementY;
            }
        });

        document.addEventListener('pointerlockchange', () => {
            this.isPointerLocked = !!document.pointerLockElement;
        });
    }

    held(code)        { return this._held.has(code); }
    justPressed(code) { return this._justPressed.has(code); }

    /** Consume accumulated mouse delta – resets to zero after read. */
    consumeMouse() {
        const dx = this.mouseDx, dy = this.mouseDy;
        this.mouseDx = 0;
        this.mouseDy = 0;
        return { dx, dy };
    }

    /** Call once per frame AFTER all input has been read. */
    flush() { this._justPressed.clear(); }

    // ── named actions ────────────────────────────────────────────────────────
    get forward()  { return this.held('KeyW') || this.held('ArrowUp');    }
    get backward() { return this.held('KeyS') || this.held('ArrowDown');  }
    get left()     { return this.held('KeyA') || this.held('ArrowLeft');  }
    get right()    { return this.held('KeyD') || this.held('ArrowRight'); }
    get jump()     { return this.justPressed('Space'); }
    get boost()    { return this.held('ShiftLeft') || this.held('ShiftRight'); }
}

