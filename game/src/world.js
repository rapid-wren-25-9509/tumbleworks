// The physics world: the matter.js engine, the yard (ground, walls, crane),
// the wrecking ball on its chain, the star, the earthquake, debris particles
// and the run event log. This module owns the simulation; main.js owns the
// screens and the loop that steps it.

import { FIELD, LAYOUT, YARD, BRIDGE, TEST, SCORE, BRIDGE_SCORE, WIND, BUDGET, PARTS } from './config.js';
import { addPart, removePart, mainBody } from './parts.js';
import { mulberry32, range } from './random.js';

const { Engine, Bodies, Body, Composite, Constraint, Events } = window.Matter;

/** Pixels per metre, for the height readout (the star sits at 23 m). */
export const PX_PER_M = 20;

export class World {
  constructor(sfx, onEvent) {
    this.sfx = sfx;
    this.onEvent = onEvent; // (kind, text) -> run log entry
    this.engine = Engine.create({ enableSleeping: false });
    this.engine.gravity.y = 1;
    this.world = this.engine.world;
    this.rand = mulberry32(20261129);
    this.parts = []; // placed player parts, in placement order
    this.particles = []; // {x,y,vx,vy,life,maxLife,color,size,grav}
    this.dust = []; // ambient dust motes, cosmetic
    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      this.clouds.push({
        x: range(this.rand, 0, FIELD.width), y: range(this.rand, 60, 200),
        s: range(this.rand, 0.6, 1.4), speed: range(this.rand, 2, 6),
      });
    }
    for (let i = 0; i < 26; i++) {
      this.dust.push({
        x: range(this.rand, LAYOUT.play.x, LAYOUT.play.x + LAYOUT.play.w),
        y: range(this.rand, LAYOUT.play.y, YARD.groundY),
        r: range(this.rand, 1, 2.4), drift: range(this.rand, 2, 9),
      });
    }
    this.time = 0;
    this.testTime = 0;
    this.testing = false;
    this.quakeT = 0;
    this.shake = 0; // screen-shake magnitude, decays each step
    this.starReached = false;
    this.starFlash = 0;
    this.ballHits = 0;
    this.bombsUsed = 0;
    this.collapses = 0;
    this.maxHeightM = 0;
    this.settledT = 0;
    this.launched = false;
    // Mode and bridge state.
    this.mode = 'tower';
    this.groundBodies = []; // the static ground slab(s) for the current mode
    this.groundSlabs = []; // {x, w} rects the renderer draws, one per slab
    this.welds = []; // stiff constraints that bolt preset builds together
    this.cart = null; // the bridge cart: { bed, wheels, bodies, constraints }
    this.cartDriving = false;
    this.cartStartX = BRIDGE.cartStart.x;
    this.maxCartX = this.cartStartX;
    this.flagReached = false;
    this.flagFlash = 0;
    this.cartFell = false;
    this.cartCrossed = false;
    // Wind, in m/s: a horizontal force on every free body while non-zero.
    this.wind = 0;
    this._buildYard();
    this._buildCrane();
    this._wireCollisions();
  }

  // ---- static yard -------------------------------------------------------

  _buildYard() {
    const p = LAYOUT.play;
    const leftWall = Bodies.rectangle(
      p.x - 10, YARD.groundY - 300, 20, 640,
      { isStatic: true, friction: 0.2, label: 'wall' },
    );
    const rightWall = Bodies.rectangle(
      p.x + p.w + 10, YARD.groundY - 300, 20, 640,
      { isStatic: true, friction: 0.2, label: 'wall' },
    );
    // A ceiling keeps balloons (and anything thrown) inside the yard.
    const ceiling = Bodies.rectangle(
      p.x + p.w / 2, p.y - 12, p.w + 40, 20,
      { isStatic: true, friction: 0.2, label: 'wall' },
    );
    Composite.add(this.world, [leftWall, rightWall, ceiling]);
    this._buildGround('tower');
  }

  /** The ground slab(s) for a mode: one slab for TOWER, two slabs with a chasm between them for BRIDGE. */
  _buildGround(mode) {
    for (const b of this.groundBodies) Composite.remove(this.world, b);
    this.groundBodies = [];
    this.groundSlabs = [];
    const p = LAYOUT.play;
    const mk = (x, w) => {
      const slab = Bodies.rectangle(
        x + w / 2, YARD.groundY + YARD.groundH / 2, w, YARD.groundH,
        { isStatic: true, friction: 0.9, label: 'ground' },
      );
      this.groundBodies.push(slab);
      this.groundSlabs.push({ x, w });
      return slab;
    };
    if (mode === 'bridge') {
      // Left bank: from the playfield's left edge to the chasm.
      mk(p.x - 20, BRIDGE.gapLeft - (p.x - 20));
      // Right bank: from the chasm to the playfield's right edge.
      mk(BRIDGE.gapRight, (p.x + p.w + 20) - BRIDGE.gapRight);
    } else {
      mk(p.x - 20, p.w + 40);
    }
    Composite.add(this.world, this.groundBodies);
    this.ground = this.groundBodies[0];
  }

  /** Switch mode: rebuild the ground, clear the yard and reset the run. */
  setMode(mode) {
    if (mode !== 'tower' && mode !== 'bridge') return;
    this.mode = mode;
    this.clearAll();
    this._buildGround(mode);
  }

  /** Bolt two bodies together at the given body-local points, holding them `length` apart. */
  weldBodies(bodyA, pointA, bodyB, pointB, length) {
    const c = Constraint.create({
      bodyA, pointA, bodyB, pointB,
      stiffness: 1, length,
    });
    Composite.add(this.world, c);
    this.welds.push({ constraint: c, bodies: [bodyA, bodyB] });
    return c;
  }

  /** Bolt a body to a fixed world point (its body-local point stays there). */
  weldToPoint(body, pointB, x, y) {
    const c = Constraint.create({
      pointA: { x, y }, bodyB: body, pointB,
      stiffness: 1, length: 0,
    });
    Composite.add(this.world, c);
    this.welds.push({ constraint: c, bodies: [body] });
    return c;
  }

  /** Drop every weld touching any of these bodies (a deleted part takes its welds with it). */
  _dropWeldsFor(bodies) {
    for (let i = this.welds.length - 1; i >= 0; i--) {
      if (this.welds[i].bodies.some((b) => bodies.includes(b))) {
        Composite.remove(this.world, this.welds[i].constraint);
        this.welds.splice(i, 1);
      }
    }
  }

  _dropAllWelds() {
    for (const w of this.welds) Composite.remove(this.world, w.constraint);
    this.welds = [];
  }
  _buildCrane() {
    const pivot = YARD.cranePivot;
    this.ball = Bodies.circle(
      pivot.x, pivot.y + YARD.chainLen, YARD.ballR,
      { density: 0.012, friction: 0.4, restitution: 0.15, label: 'ball' },
    );
    this.chain = Constraint.create({
      pointA: { x: pivot.x, y: pivot.y },
      bodyB: this.ball, pointB: { x: 0, y: 0 },
      stiffness: 1, length: YARD.chainLen,
    });
    // Park the ball up and out of the way until the test starts.
    Body.setPosition(this.ball, { x: YARD.ballPark.x, y: YARD.ballPark.y });
    Body.setStatic(this.ball, true);
    Composite.add(this.world, [this.ball, this.chain]);
  }

  // ---- collisions --------------------------------------------------------

  _wireCollisions() {
    Events.on(this.engine, 'collisionStart', (ev) => {
      for (const pair of ev.pairs) {
        const a = pair.bodyA;
        const b = pair.bodyB;
        const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
        const labels = [a.label, b.label];
        const isBallHit = labels.includes('ball') && (labels.some((l) => l.startsWith('part:')));
        if (isBallHit && rel > 3) {
          this.ballHits++;
          this.shake = Math.min(14, this.shake + rel * 0.9);
          this.sfx.thud(rel / 14);
          const hitBody = a.label === 'ball' ? b : a;
          const hitKind = hitBody.label.replace('part:', '').toUpperCase();
          this._burst(hitBody.position, '#ffc93d', 10, 3);
          this.onEvent('hit', `Wrecking ball smashed a ${hitKind} (hit #${this.ballHits})`);
        } else if (rel > 6 && (labels.some((l) => l.startsWith('part:')))) {
          // A hard part-on-part or part-on-ground crash.
          this.shake = Math.min(10, this.shake + rel * 0.35);
          this.sfx.crash(rel / 16);
          const body = a.label.startsWith('part:') ? a : b;
          this._burst(body.position, '#d8c9a8', 6, 2);
        }
        // A bomb goes off on a hard knock.
        for (const body of [a, b]) {
          if (body.label === 'part:bomb' && rel > 4.5 && !body.plugin.exploded) {
            this.explodeBomb(body);
          }
        }
      }
    });
  }

  // ---- player actions ----------------------------------------------------

  placePart(part) {
    addPart(this.world, part);
    this.parts.push(part);
    this.sfx.place();
    this.onEvent('place', `${part.label} placed (${this.parts.length}/${BUDGET})`);
    return part;
  }

  removePartAt(x, y) {
    // Find the topmost player part whose body contains the point.
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const part = this.parts[i];
      for (const body of part.bodies) {
        if (window.Matter.Bounds.contains(body.bounds, { x, y }) &&
            window.Matter.Vertices.contains(body.vertices, { x, y })) {
          this._dropWeldsFor(part.bodies);
          removePart(this.world, part);
          this.parts.splice(i, 1);
          this.sfx.remove();
          this.onEvent('remove', `${part.label} removed`);
          return part;
        }
      }
    }
    return null;
  }

  clearAll() {
    for (const part of [...this.parts]) removePart(this.world, part);
    this.parts = [];
    this.particles = [];
    this._dropAllWelds();
    this.starReached = false;
    this.starFlash = 0;
    this.ballHits = 0;
    this.bombsUsed = 0;
    this.collapses = 0;
    this.maxHeightM = 0;
    this.testTime = 0;
    this.testing = false;
    this.launched = false;
    this._removeCart();
    this.cartDriving = false;
    this.cartStartX = BRIDGE.cartStart.x;
    this.maxCartX = this.cartStartX;
    this.flagReached = false;
    this.flagFlash = 0;
    this.cartFell = false;
    this.cartCrossed = false;
    this._parkBall();
  }

  _parkBall() {
    Body.setStatic(this.ball, true);
    Body.setPosition(this.ball, { x: YARD.ballPark.x, y: YARD.ballPark.y });
    Body.setVelocity(this.ball, { x: 0, y: 0 });
    Body.setAngularVelocity(this.ball, 0);
  }

  /** Start the test: the ball swings in and the ground shakes. */
  startTest() {
    if (this.testing || this.parts.length === 0) return false;
    this.testing = true;
    this.testTime = 0;
    this.settledT = 0;
    this.quakeT = TEST.quakeSeconds;
    Body.setStatic(this.ball, false);
    // Release the ball from its parked spot with a hard shove toward the
    // tower: it swings down through the build zone on its chain.
    Body.setPosition(this.ball, { x: YARD.ballPark.x, y: YARD.ballPark.y });
    Body.setVelocity(this.ball, { x: -14, y: 1 });
    this.sfx.whoosh();
    this.onEvent('test', 'TEST started — the wrecking ball swings in!');
    return true;
  }

  // ---- the bridge cart ---------------------------------------------------

  /** Build the cart: a bed on two driven wheels, parked on the left bank. */
  spawnCart() {
    if (this.cart) return this.cart;
    const s = BRIDGE.cartStart;
    // One shared collision group so the bed and wheels never push each other apart.
    const group = Body.nextGroup(true);
    const bed = Bodies.rectangle(s.x, s.y, 120, 16, {
      density: 0.002, friction: 0.5, restitution: 0.05, label: 'cart',
      collisionFilter: { group },
    });
    // Big wheels (r 26) so the 16 px deck step is an easy climb (step/radius
    // 0.62, not 0.8). They sit 18 px below the bed's centre, touching the
    // ground; the axle pins each wheel centre exactly to the bed's
    // (±42, +18) point, so nothing yanks the cart at spawn.
    const wheelL = Bodies.circle(s.x - 42, s.y + 18, 26, {
      density: 0.002, friction: 0.8, restitution: 0.2, label: 'cart',
      collisionFilter: { group },
    });
    const wheelR = Bodies.circle(s.x + 42, s.y + 18, 26, {
      density: 0.002, friction: 0.8, restitution: 0.2, label: 'cart',
      collisionFilter: { group },
    });
    const axL = Constraint.create({
      bodyA: bed, pointA: { x: -42, y: 18 },
      bodyB: wheelL, pointB: { x: 0, y: 0 },
      stiffness: 1, length: 0,
    });
    const axR = Constraint.create({
      bodyA: bed, pointA: { x: 42, y: 18 },
      bodyB: wheelR, pointB: { x: 0, y: 0 },
      stiffness: 1, length: 0,
    });
    this.cart = { bed, wheels: [wheelL, wheelR], bodies: [bed, wheelL, wheelR], constraints: [axL, axR] };
    Composite.add(this.world, [...this.cart.bodies, ...this.cart.constraints]);
    this.cartStartX = bed.position.x;
    this.maxCartX = this.cartStartX;
    return this.cart;
  }

  _removeCart() {
    if (!this.cart) return;
    for (const body of this.cart.bodies) Composite.remove(this.world, body);
    for (const c of this.cart.constraints) Composite.remove(this.world, c);
    this.cart = null;
    this.cartDriving = false;
  }

  /** BRIDGE test: spawn the cart and drive it for the flag. */
  startBridge() {
    if (this.testing || this.mode !== 'bridge') return false;
    this.spawnCart();
    this.testing = true;
    this.testTime = 0;
    this.settledT = 0;
    this.cartDriving = true;
    this.sfx.whoosh();
    this.onEvent('launch', 'LAUNCH! The cart rolls for the flag');
    return true;
  }

  /** True when the bridge run has run its course (flag, fall, time out or settled). */
  bridgeDone() {
    if (!this.testing) return false;
    if (this.flagReached || this.cartFell) return true;
    if (this.testTime >= TEST.maxSeconds) return true;
    return this.settledT >= TEST.settleSeconds && this.testTime > TEST.minSeconds;
  }

  /** The bridge's span: the horizontal extent of parts that cross the chasm, in metres. */
  bridgeSpanM() {
    let min = Infinity;
    let max = -Infinity;
    for (const part of this.parts) {
      for (const body of part.bodies) {
        const b = body.bounds;
        if (b.max.x < BRIDGE.gapLeft || b.min.x > BRIDGE.gapRight) continue;
        if (b.min.y > YARD.groundY - 4) continue; // deck-level, not the ground
        min = Math.min(min, b.min.x);
        max = Math.max(max, b.max.x);
      }
    }
    if (!isFinite(min)) return 0;
    return (max - min) / PX_PER_M;
  }

  /** How far the cart got from its start, in metres. */
  cartDistanceM() {
    return Math.max(0, (this.maxCartX - this.cartStartX) / PX_PER_M);
  }

  /** Give a wheeled build a shove to the right (LAUNCH). */
  launch() {
    if (!this.testing) return false;
    this.launched = true;
    for (const part of this.parts) {
      for (const body of part.bodies) {
        if (body.isStatic) continue;
        Body.applyForce(body, body.position, { x: 0.02 * body.mass, y: -0.004 * body.mass });
      }
    }
    this.onEvent('launch', 'LAUNCH! The build gets a shove');
    return true;
  }

  /** Blow a bomb up: radial force, sparks, smoke, and the log. */
  explodeBomb(body) {
    if (body.plugin.exploded) return;
    body.plugin.exploded = true;
    this.bombsUsed++;
    const pos = { x: body.position.x, y: body.position.y };
    const R = 190;
    for (const other of Composite.allBodies(this.world)) {
      if (other === body || other.isStatic) continue;
      const dx = other.position.x - pos.x;
      const dy = other.position.y - pos.y;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 1) {
        const f = (1 - d / R) * 0.045 * other.mass;
        Body.applyForce(other, other.position, { x: (dx / d) * f, y: (dy / d) * f - 0.01 * other.mass });
      }
    }
    this._burst(pos, '#ff7a3d', 26, 5);
    this._burst(pos, '#3a3a3a', 14, 3);
    this._burst(pos, '#ffe45c', 12, 4);
    this.shake = Math.min(16, this.shake + 9);
    this.sfx.boom();
    this.onEvent('bomb', 'BOOM! A bomb went off');
    Composite.remove(this.world, body);
    // Drop the bomb from the player's part list (it is gone now).
    const idx = this.parts.findIndex((p) => p.bodies.includes(body));
    if (idx >= 0) this.parts.splice(idx, 1);
  }

  // ---- particles ---------------------------------------------------------

  _burst(pos, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const v = (0.5 + this.rand()) * speed;
      this.particles.push({
        x: pos.x, y: pos.y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1,
        life: 0, maxLife: 0.5 + this.rand() * 0.5,
        color, size: 2 + this.rand() * 3.5, grav: 0.25,
      });
    }
  }

  // ---- per-step update ---------------------------------------------------

  step(dt) {
    this.time += dt;
    // Balloons pull upward: a gentle lift, a little stronger than gravity.
    for (const part of this.parts) {
      if (part.kind !== 'balloon') continue;
      for (const body of part.bodies) {
        Body.applyForce(body, body.position, { x: 0, y: -0.0015 * body.mass });
      }
    }
    // Wind: a real horizontal force on every free body (balloons drift most).
    if (this.wind !== 0) {
      for (const body of Composite.allBodies(this.world)) {
        if (body.isStatic) continue;
        Body.applyForce(body, body.position, { x: this.wind * WIND.force * body.mass, y: 0 });
      }
    }
    // The cart drives: spin the wheels and push the bed along. Strong
    // enough to climb the deck's 16 px step, gentle enough not to launch
    // off it — a fast cart goes airborne at the step and flies over the
    // gap instead of rolling across the bridge.
    if (this.cartDriving && this.cart) {
      for (const wheel of this.cart.wheels) Body.setAngularVelocity(wheel, 0.15);
      Body.applyForce(this.cart.bed, this.cart.bed.position, { x: 0.001 * this.cart.bed.mass, y: 0 });
    }
    // Earthquake: small random horizontal nudges while the quake lasts.
    if (this.quakeT > 0) {
      this.quakeT -= dt;
      this.shake = Math.max(this.shake, 3);
      for (const part of this.parts) {
        const body = mainBody(part);
        if (body.isStatic) continue;
        Body.applyForce(body, body.position, {
          x: (this.rand() - 0.5) * 0.004 * body.mass,
          y: 0,
        });
      }
    }
    Engine.update(this.engine, dt * 1000);
    // Particles.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.grav;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    // Clouds drift; dust drifts.
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > FIELD.width + 120) c.x = -120;
    }
    for (const d of this.dust) {
      d.y -= d.drift * dt * 0.2;
      if (d.y < LAYOUT.play.y + 10) d.y = YARD.groundY - 4;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);
    if (this.starFlash > 0) this.starFlash -= dt;
    if (this.flagFlash > 0) this.flagFlash -= dt;
    // Height: the highest structural part (beam, block, wheel, bomb),
    // measured from the ground. Balloons and ropes are lift and rigging, not
    // structure — a lone balloon must not count as a tower.
    let top = YARD.groundY;
    for (const part of this.parts) {
      if (part.kind === 'balloon' || part.kind === 'rope') continue;
      for (const body of part.bodies) {
        top = Math.min(top, body.bounds.min.y);
      }
    }
    const heightM = Math.max(0, (YARD.groundY - top) / PX_PER_M);
    if (heightM > this.maxHeightM) this.maxHeightM = heightM;
    // Star (TOWER only): reached when any player part comes within the star's glow.
    if (this.mode === 'tower' && !this.starReached) {
      const s = YARD.star;
      for (const part of this.parts) {
        const body = mainBody(part);
        if (Math.hypot(body.position.x - s.x, body.position.y - s.y) < s.r + 46) {
          this.starReached = true;
          this.starFlash = 1.2;
          this.onEvent('star', 'STAR REACHED! The tower touched the star');
          this.sfx.fanfare();
          break;
        }
      }
    }
    // Flag, crossing and falling (BRIDGE only): tracked from the cart's bed.
    if (this.mode === 'bridge' && this.cart) {
      const bed = this.cart.bed;
      this.maxCartX = Math.max(this.maxCartX, bed.position.x);
      if (!this.flagReached) {
        const f = BRIDGE.flag;
        if (Math.hypot(bed.position.x - f.x, bed.position.y - (YARD.groundY - 40)) < 70) {
          this.flagReached = true;
          this.flagFlash = 1.2;
          this.cartDriving = false;
          this.onEvent('flag', 'FLAG REACHED! The cart made it across');
          this.sfx.fanfare();
        }
      }
      if (bed.position.x > BRIDGE.gapRight + 20) this.cartCrossed = true;
      if (!this.cartFell && bed.position.y > YARD.groundY + 70) {
        this.cartFell = true;
        this.cartDriving = false;
        this.onEvent('fall', 'The cart fell into the chasm!');
      }
    }
    // Test bookkeeping: settle detection and the end of the test.
    if (this.testing) {
      this.testTime += dt;
      let speedSum = 0;
      let n = 0;
      for (const part of this.parts) {
        for (const body of part.bodies) {
          speedSum += Math.hypot(body.velocity.x, body.velocity.y);
          n++;
        }
      }
      // The cart counts too: a cart stopped on the near bank has settled.
      if (this.cart) {
        for (const body of this.cart.bodies) {
          speedSum += Math.hypot(body.velocity.x, body.velocity.y);
          n++;
        }
      }
      const mean = n ? speedSum / n : 0;
      if (mean < TEST.settleSpeed && this.testTime > TEST.minSeconds) {
        this.settledT += dt;
      } else {
        this.settledT = 0;
      }
    }
  }

  /** True when the test has run its course (time out or settled). */
  testDone() {
    if (!this.testing) return false;
    if (this.mode === 'bridge') return this.bridgeDone();
    return this.testTime >= TEST.maxSeconds || this.settledT >= TEST.settleSeconds;
  }

  /** Parts that moved far from where they were placed, or fell over. */
  collapsedParts() {
    let count = 0;
    for (const part of this.parts) {
      const body = mainBody(part);
      const moved = Math.hypot(body.position.x - part.birth.x, body.position.y - part.birth.y);
      const tipped = Math.abs(((body.angle - part.birth.angle + Math.PI) % (2 * Math.PI)) - Math.PI);
      if (moved > 90 || tipped > 1.1) count++;
    }
    return count;
  }

  /** Parts still close to their birth pose: the "intact" count. */
  intactParts() {
    let count = 0;
    for (const part of this.parts) {
      const body = mainBody(part);
      const moved = Math.hypot(body.position.x - part.birth.x, body.position.y - part.birth.y);
      const tipped = Math.abs(((body.angle - part.birth.angle + Math.PI) % (2 * Math.PI)) - Math.PI);
      if (moved <= 90 && tipped <= 1.1) count++;
    }
    return count;
  }

  /** The run's score: height + intact parts + star + survival (TOWER), or distance + intact parts + flag (BRIDGE). */
  computeScore() {
    if (this.mode === 'bridge') {
      const distanceM = this.cartDistanceM();
      const distanceScore = Math.round(distanceM * BRIDGE_SCORE.perMetre);
      const intact = this.intactParts();
      const intactScore = intact * BRIDGE_SCORE.perIntactPart;
      const flagScore = this.flagReached ? BRIDGE_SCORE.flagBonus : 0;
      return {
        total: distanceScore + intactScore + flagScore,
        distanceM, distanceScore, intact, intactScore, flagScore,
      };
    }
    const heightScore = Math.round(this.maxHeightM * SCORE.perMetre);
    const intact = this.intactParts();
    const intactScore = intact * SCORE.perIntactPart;
    const starScore = this.starReached ? SCORE.starBonus : 0;
    const surviveScore = this.testing && this.collapsedParts() <= this.parts.length / 2 ? SCORE.surviveBonus : 0;
    return {
      total: heightScore + intactScore + starScore + surviveScore,
      heightScore, intact, intactScore, starScore, surviveScore,
    };
  }

  /** Did the run survive: tower still half-standing (TOWER), or the flag reached (BRIDGE)? */
  survived() {
    if (this.mode === 'bridge') return this.flagReached;
    return this.parts.length > 0 && this.intactParts() >= Math.ceil(this.parts.length / 2);
  }
}
