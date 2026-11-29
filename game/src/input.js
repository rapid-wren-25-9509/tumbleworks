// Pointer and keyboard input: toolbar selection, click/drag placement with a
// ghost preview, rotation, deletion, and the hotkeys. This module owns the
// input state; main.js owns what the game does with it.

import { LAYOUT, PARTS, PART_ORDER, BUDGET, SCENES, MODES } from './config.js';

/** The toolbar buttons, laid out in the toolbar strip. In BRIDGE mode the TEST button is LAUNCH. */
export function toolbarButtons(mode = 'tower') {
  const bar = LAYOUT.toolbar;
  const n = PART_ORDER.length + 3; // 6 parts + rotate + delete + TEST/LAUNCH
  const w = Math.min(86, (bar.w - 16) / n);
  const buttons = [];
  PART_ORDER.forEach((kind, i) => {
    const def = PARTS[kind];
    buttons.push({
      id: `part:${kind}`, kind, label: def.name, sub: def.sub, key: def.key,
      x: bar.x + 8 + i * (w + 4), y: bar.y + 5, w, h: 38,
    });
  });
  const after = bar.x + 8 + PART_ORDER.length * (w + 4);
  buttons.push({ id: 'rotate', label: 'ROTATE', sub: 'R · 45°', key: 'r', x: after, y: bar.y + 5, w, h: 38 });
  buttons.push({ id: 'delete', label: 'DELETE', sub: 'right-click', key: 'd', x: after + w + 4, y: bar.y + 5, w, h: 38 });
  buttons.push({
    id: 'test', label: mode === 'bridge' ? '▶ LAUNCH' : '▶ TEST', sub: 'Space', key: ' ',
    x: after + 2 * (w + 4), y: bar.y + 5, w, h: 38,
  });
  return buttons;
}

/** The LAUNCH button, shown only while a test runs, at the toolbar's right end. */
export function launchButton() {
  const bar = LAYOUT.toolbar;
  return { x: bar.x + bar.w - 108, y: bar.y + 5, w: 100, h: 38 };
}

/** The mode tabs in the top bar: TOWER / BRIDGE. */
export function topBarButtons() {
  const tabs = [];
  const ids = ['tower', 'bridge'];
  ids.forEach((id, i) => {
    tabs.push({
      id: `mode:${id}`, mode: id, label: MODES[id].name,
      x: 720 + i * 94, y: 8, w: 86, h: 32,
    });
  });
  return tabs;
}

/** The scene preset buttons in the left column's SCENE panel (2x2). */
export function sceneButtons() {
  const panel = LAYOUT.scene;
  const buttons = [];
  SCENES.forEach((scene, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    buttons.push({
      id: `scene:${scene.id}`, scene: scene.id, label: scene.label,
      x: panel.x + 10 + col * 73, y: panel.y + 30 + row * 40, w: 67, h: 34,
    });
  });
  return buttons;
}

/** The big buttons on the title and result screens (logical coords). */
export function screenButtons(screen) {
  if (screen === 'title') {
    return [
      { id: 'tower', label: '🗼 TOWER', x: 400, y: 500, w: 220, h: 56 },
      { id: 'bridge', label: '🌉 BRIDGE', x: 660, y: 500, w: 220, h: 56 },
    ];
  }
  if (screen === 'result') {
    return [
      { id: 'rebuild', label: '↻ REBUILD', x: 400, y: 606, w: 220, h: 52 },
      { id: 'menu', label: 'MENU', x: 660, y: 606, w: 220, h: 52 },
    ];
  }
  return [];
}

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game; // main.js's Game object (callbacks below)
    this.mouse = { x: 0, y: 0, down: false, inside: false };
    this.selected = 'beam';
    this.angle = 0; // ghost rotation, radians
    this.deleteMode = false;
    this.dragPlaceT = 0;
    this._bind();
  }

  _toLogical(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (1280 / rect.width),
      y: (ev.clientY - rect.top) * (720 / rect.height),
    };
  }

  _bind() {
    this.canvas.addEventListener('pointermove', (ev) => {
      const p = this._toLogical(ev);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.inside = true;
    });
    this.canvas.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      this.game.sfx.ensure();
      const p = this._toLogical(ev);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      if (ev.button === 2) {
        this.game.tryDelete(p.x, p.y);
        return;
      }
      this.game.click(p.x, p.y);
    });
    this.canvas.addEventListener('pointerup', () => { this.mouse.down = false; });
    this.canvas.addEventListener('pointerleave', () => { this.mouse.inside = false; });
    this.canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat) return;
      this.game.sfx.ensure();
      this.game.key(ev.key);
    });
  }

  /** The part under the ghost, if placement there is legal. */
  ghostValid(game) {
    const p = LAYOUT.play;
    const m = this.mouse;
    if (!m.inside) return false;
    if (m.x < p.x + 30 || m.x > p.x + p.w - 30) return false;
    if (m.y < p.y + 40 || m.y > 600) return false;
    if (game.world.parts.length >= BUDGET) return false;
    return true;
  }
}
