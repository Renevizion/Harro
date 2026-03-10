/**
 * Lightweight 2D vector used throughout the physics engine.
 * All non-mutating methods return new Vec2 instances.
 * Methods suffixed with "Self" mutate in place for hot paths.
 */
export class Vec2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    clone() { return new Vec2(this.x, this.y); }

    set(x, y) {
        this.x = x;
        this.y = y;
        return this;
    }

    // ── immutable operators ──────────────────────────────────────────────────
    add(v)  { return new Vec2(this.x + v.x, this.y + v.y); }
    sub(v)  { return new Vec2(this.x - v.x, this.y - v.y); }
    mul(s)  { return new Vec2(this.x * s,   this.y * s);   }
    div(s)  { return s !== 0 ? new Vec2(this.x / s, this.y / s) : new Vec2(); }

    // ── mutating operators ───────────────────────────────────────────────────
    addSelf(v)  { this.x += v.x; this.y += v.y; return this; }
    subSelf(v)  { this.x -= v.x; this.y -= v.y; return this; }
    mulSelf(s)  { this.x *= s;   this.y *= s;   return this; }

    // ── geometry ─────────────────────────────────────────────────────────────
    dot(v)      { return this.x * v.x + this.y * v.y; }
    cross(v)    { return this.x * v.y - this.y * v.x; }
    lengthSq()  { return this.x * this.x + this.y * this.y; }
    length()    { return Math.sqrt(this.lengthSq()); }
    distSq(v)   { return this.sub(v).lengthSq(); }
    dist(v)     { return this.sub(v).length(); }
    angle()     { return Math.atan2(this.y, this.x); }

    normalize() {
        const l = this.length();
        return l > 0 ? this.div(l) : new Vec2();
    }

    normalizeSelf() {
        const l = this.length();
        if (l > 0) { this.x /= l; this.y /= l; }
        return this;
    }

    /** Return a copy clamped to `max` length. */
    limit(max) {
        const l = this.length();
        return l > max ? this.div(l).mul(max) : this.clone();
    }

    /** Mutate to at most `max` length. */
    limitSelf(max) {
        const l = this.length();
        if (l > max) { this.x = (this.x / l) * max; this.y = (this.y / l) * max; }
        return this;
    }

    /** Reflect off a (unit) normal. */
    reflect(n) {
        const d = 2 * this.dot(n);
        return new Vec2(this.x - d * n.x, this.y - d * n.y);
    }

    // ── static helpers ────────────────────────────────────────────────────────
    static fromAngle(a) { return new Vec2(Math.cos(a), Math.sin(a)); }

    static lerp(a, b, t) {
        return new Vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    }

    toString() { return `Vec2(${this.x.toFixed(2)}, ${this.y.toFixed(2)})`; }
}
