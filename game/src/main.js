// TUMBLEWORKS — the game itself: screens (title / build / test / result),
// the loop, clicks and keys, scoring and the test hooks the screenshots and
// the self-test use. The physics lives in world.js, the drawing in render.js.

import { FIELD, STEP, LAYOUT, PART_ORDER, BUDGET, TIPS, BEST_KEY, SLOWMO, WIND } from './config.js';
import { World } from './world.js';
import { createPart } from './parts.js';
import { Renderer } from './render.js';
import { Input, toolbarButtons, screenButtons, launchButton, topBarButtons, sceneButtons } from './input.js';
import { SoundFX } from './audio.js';
import { buildResult } from './results.js';
import { setupShot, runSelfTest, buildDemoTower, applyPreset } from './shots.js';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.sfx = new SoundFX();
    this.world = new World(this.sfx, (kind, text) => this.log(kind, text));
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas, this);
    this.screen = 'title';
    this.mode = 'tower';
    this.slowmo = false;
    this.timeScale = 1; // 1 normally, SLOWMO while slow-mo is on
    this.runLog = [];
    this.result = null;
    this.frozen = false;
    this.best = this._loadBest();
    this.tipIdx = 0;
    this.tip = TIPS[0];
    this.tipT = 0;
    this.dragT = 0;
    this.acc = 0;
    this.lastT = 0;
    buildDemoTower(this);
    this.log('start', 'Welcome to TUMBLEWORKS — build a tower to the star.');
  }

  // ---- persistence ---------------------------------------------------------

  _loadBest() {
    try {
      return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  }

  _saveBest() {
    try {
      localStorage.setItem(BEST_KEY, String(this.best));
    } catch {
      // Private mode or file:// without storage: best score just does not persist.
    }
  }

  log(kind, text) {
    this.runLog.push({ t: this.world.time, kind, text });
    if (this.runLog.length > 40) this.runLog.shift();
  }

  // ---- screens -------------------------------------------------------------

  /** Switch mode (TOWER / BRIDGE): rebuilds the yard and clears the run. */
  setMode(mode) {
    if (mode !== 'tower' && mode !== 'bridge') return;
    if (this.mode === mode && this.screen === 'build') return;
    this.mode = mode;
    this.world.setMode(mode);
    this.runLog = [];
    this.result = null;
    this.screen = 'build';
    this.log('start', mode === 'bridge'
      ? 'BRIDGE mode — span the gap, then LAUNCH the cart to the flag.'
      : 'TOWER mode — build to the star, then survive the ball.');
    this.sfx.click();
  }

  /** Slow-mo: the world runs at SLOWMO speed while on. */
  setSlowmo(on) {
    this.slowmo = !!on;
    this.timeScale = this.slowmo ? SLOWMO : 1;
    this.log('slowmo', this.slowmo ? 'Slow-mo ON — time crawls.' : 'Slow-mo off — full speed.');
  }

  /** Cycle the wind: 0 → +2 → −2 → 0 m/s. */
  cycleWind() {
    const idx = WIND.cycle.indexOf(this.world.wind);
    this.world.wind = WIND.cycle[(idx + 1) % WIND.cycle.length];
    const w = this.world.wind;
    this.log('wind', w === 0 ? 'Wind calm.' : `Wind ${w > 0 ? '→' : '←'} ${Math.abs(w)} m/s.`);
    this.sfx.click();
  }

  startGame(mode = 'tower') {
    this.setMode(mode);
    this.log('start', mode === 'bridge'
      ? 'Build started — bridge the gap, then LAUNCH the cart.'
      : 'Build started — reach the star, then survive the ball.');
  }

  rebuild() {
    this.world.clearAll();
    this.runLog = [];
    this.result = null;
    this.screen = 'build';
    this.log('start', 'Rebuild — the yard is clear. Build it better.');
  }

  toMenu() {
    this.world.clearAll();
    this.setMode('tower');
    buildDemoTower(this);
    this.screen = 'title';
  }

  startTest() {
    if (this.screen !== 'build') return;
    if (this.mode === 'bridge') {
      if (this.world.startBridge()) this.screen = 'test';
      return;
    }
    if (this.world.startTest()) this.screen = 'test';
  }

  finishTest() {
    const score = this.world.computeScore();
    const prevBest = this.best;
    const isNewBest = score.total > this.best;
    if (isNewBest) {
      this.best = score.total;
      this._saveBest();
    }
    this.result = buildResult(this.world, this.runLog, score, this.best, isNewBest, prevBest);
    this.screen = 'result';
    this.log('end', `Test over — score ${score.total}, grade ${this.result.grade}.`);
    if (this.result.grade === 'C') this.sfx.sadTrombone();
    else if (this.result.grade === 'S' || this.result.grade === 'A') this.sfx.fanfare();
  }

  // ---- placement -----------------------------------------------------------

  _inYard(x, y) {
    const p = LAYOUT.play;
    return x >= p.x + 30 && x <= p.x + p.w - 30 && y >= p.y + 40 && y <= 600;
  }

  tryPlace(x, y) {
    if (this.screen !== 'build') return false;
    if (!this._inYard(x, y)) return false;
    if (this.world.parts.length >= BUDGET) return false;
    const part = createPart(this.input.selected, x, y, this.input.angle);
    this.world.placePart(part);
    return true;
  }

  tryDelete(x, y) {
    if (this.screen !== 'build') return false;
    return !!this.world.removePartAt(x, y);
  }

  // ---- input ---------------------------------------------------------------

  _hit(b, x, y) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }

  click(x, y) {
    if (this.screen === 'title') {
      for (const b of screenButtons('title')) {
        if (this._hit(b, x, y)) this.startGame(b.id);
      }
      return;
    }
    if (this.screen === 'result') {
      for (const b of screenButtons('result')) {
        if (this._hit(b, x, y)) {
          if (b.id === 'rebuild') this.rebuild();
          else this.toMenu();
        }
      }
      return;
    }
    // Build / test: mode tabs first, then scene presets.
    if (this.screen === 'build') {
      for (const b of topBarButtons()) {
        if (this._hit(b, x, y)) {
          this.setMode(b.mode);
          return;
        }
      }
      for (const b of sceneButtons()) {
        if (this._hit(b, x, y)) {
          applyPreset(this, b.scene);
          this.sfx.click();
          return;
        }
      }
    }
    // Toolbar.
    for (const b of toolbarButtons(this.mode)) {
      if (!this._hit(b, x, y)) continue;
      if (b.id === 'test') { this.startTest(); return; }
      if (b.id === 'rotate') {
        this.input.angle = (this.input.angle + Math.PI / 4) % (Math.PI * 2);
        this.sfx.click();
        return;
      }
      if (b.id === 'delete') {
        this.input.deleteMode = !this.input.deleteMode;
        this.sfx.click();
        return;
      }
      if (b.kind) {
        this.input.selected = b.kind;
        this.input.deleteMode = false;
        this.sfx.click();
        return;
      }
    }
    if (this.mode === 'tower' && this.world.testing && this._hit(launchButton(), x, y)) {
      this.world.launch();
      return;
    }
    // The yard: place or delete.
    if (this.input.deleteMode) this.tryDelete(x, y);
    else this.tryPlace(x, y);
  }

  key(k) {
    if (k === 'm' || k === 'M') {
      this.sfx.toggleMute();
      return;
    }
    if (this.screen === 'title') {
      if (k === ' ' || k === 'Enter') this.startGame('tower');
      if (k === '1') this.startGame('tower');
      if (k === '2') this.startGame('bridge');
      return;
    }
    if (this.screen === 'result') {
      if (k === 'r' || k === 'R' || k === 'Enter') this.rebuild();
      if (k === 'Escape') this.toMenu();
      return;
    }
    if (k === ' ') { this.startTest(); return; }
    if (k === 'r' || k === 'R') {
      this.input.angle = (this.input.angle + Math.PI / 4) % (Math.PI * 2);
      return;
    }
    if (k === 'l' || k === 'L') { this.world.launch(); return; }
    if (k === 'd' || k === 'D') {
      this.input.deleteMode = !this.input.deleteMode;
      return;
    }
    if (k === 's' || k === 'S') { this.setSlowmo(!this.slowmo); return; }
    if (k === 'w' || k === 'W') { this.cycleWind(); return; }
    if (k === 't' || k === 'T') { this.setMode('tower'); return; }
    if (k === 'b' || k === 'B') { this.setMode('bridge'); return; }
    if (k === 'Escape') { this.toMenu(); return; }
    if (k >= '1' && k <= '6') {
      const kind = PART_ORDER[Number(k) - 1];
      if (kind) {
        this.input.selected = kind;
        this.input.deleteMode = false;
        this.sfx.click();
      }
    }
  }

  // ---- loop ------------------------------------------------------------------

  _step(dt) {
    this.tipT += dt;
    if (this.tipT > 6) {
      this.tipT = 0;
      this.tipIdx = (this.tipIdx + 1) % TIPS.length;
      this.tip = TIPS[this.tipIdx];
    }
    if (this.screen === 'title' || this.screen === 'build' || this.screen === 'test') {
      // dt is STEP normally, STEP * timeScale in slow-mo: the world itself runs slower.
      this.world.step(dt);
    }
    // Drag to place, one part every 0.15 s while the pointer is held.
    if (this.screen === 'build' && this.input.mouse.down && !this.input.deleteMode) {
      this.dragT += dt;
      if (this.dragT > 0.15) {
        this.dragT = 0;
        this.tryPlace(this.input.mouse.x, this.input.mouse.y);
      }
    } else {
      this.dragT = 0;
    }
    if (this.screen === 'test' && this.world.testDone()) this.finishTest();
  }

  loop(t) {
    const dt = Math.min(0.1, (t - this.lastT) / 1000 || 0);
    this.lastT = t;
    if (!this.frozen) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n < 5) {
        // Slow-mo scales the world's step: the simulation runs slower.
        this._step(STEP * this.timeScale);
        this.acc -= STEP;
        n++;
      }
      if (n === 5) this.acc = 0;
    }
    this.renderer.render(this);
    requestAnimationFrame((nt) => this.loop(nt));
  }

  start() {
    requestAnimationFrame((t) => {
      this.lastT = t;
      this.loop(t);
    });
  }
}

// ---- boot ------------------------------------------------------------------

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}

const canvas = document.getElementById('game');
fitCanvas(canvas);
window.addEventListener('resize', () => fitCanvas(canvas));

const game = new Game(canvas);

// Test hooks: the render script and the self-test drive the game through these.
window.__tumble = {
  game,
  world: game.world,
  place: (kind, x, y, angle) => game.tryPlace(x, y),
  startTest: () => game.startTest(),
  step: (n) => { for (let i = 0; i < n; i++) game.world.step(STEP); },
  result: () => game.result,
  setMode: (m) => game.setMode(m),
  preset: (name) => applyPreset(game, name),
  setWind: (v) => { game.world.wind = v; },
  setSlowmo: (on) => game.setSlowmo(on),
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const selftest = params.get('selftest');
if (shot) {
  setupShot(game, shot);
  game.start();
  requestAnimationFrame(() => {
    window.__shotReady = true;
  });
} else if (selftest) {
  const report = runSelfTest(game);
  game.start();
  requestAnimationFrame(() => {
    window.__shotReady = true;
    void report;
  });
} else {
  game.start();
}
