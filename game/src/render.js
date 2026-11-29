// All drawing: the dusk construction yard, the crane and wrecking ball, the
// parts, the particles, the dense-but-tidy HUD and the title/result screens.
// Everything is drawn on one canvas in the fixed 1280x720 logical space, so
// a screenshot is exactly what the player sees.

import { FIELD, LAYOUT, YARD, BRIDGE, PARTS, PART_ORDER, GOALS_TOWER, GOALS_BRIDGE, BUDGET, SCORE, PALETTE, FONT } from './config.js';
import { toolbarButtons, screenButtons, topBarButtons, sceneButtons } from './input.js';
import { GRADE_STYLE } from './results.js';
import { PX_PER_M } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  // ---- frame -------------------------------------------------------------

  render(game) {
    const ctx = this.ctx;
    const w = game.world;
    ctx.save();
    // Screen shake during the test: a small random offset, seeded by time.
    if (w.shake > 0.2) {
      const s = w.shake;
      const t = w.time * 91;
      ctx.translate(Math.sin(t * 1.3) * s * 0.5, Math.cos(t * 1.7) * s * 0.4);
    }
    this._drawSky(game);
    this._drawYard(game);
    this._drawCrane(game);
    if (game.mode === 'tower') this._drawStar(game);
    if (game.mode === 'bridge') this._drawFlag(game);
    this._drawParts(game);
    if (game.mode === 'bridge') this._drawCart(game);
    this._drawBall(game);
    this._drawParticles(game);
    if (game.screen === 'build' || game.screen === 'test') this._drawGhost(game);
    ctx.restore();
    if (game.screen === 'title') this._drawTitle(game);
    else if (game.screen === 'result') this._drawResult(game);
    else {
      this._drawTopBar(game);
      this._drawGoals(game);
      this._drawSide(game);
      this._drawToolbar(game);
      this._drawBottomBar(game);
      this._drawCallouts(game);
    }
  }

  // ---- scenery -----------------------------------------------------------

  _drawSky(game) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 720);
    // Sun, low and warm.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(240, 150, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 233, 168, 0.25)';
    ctx.beginPath();
    ctx.arc(240, 150, 66, 0, Math.PI * 2);
    ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255, 244, 214, 0.75)';
    for (const c of game.world.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 30 * c.s, c.y + 6 * c.s, 36 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant skyline: flat rooftops and a far crane, darker than the sky.
    ctx.fillStyle = 'rgba(120, 52, 32, 0.45)';
    const roofs = [[180, 470, 120, 130], [330, 500, 90, 100], [1010, 480, 110, 120], [880, 510, 80, 90]];
    for (const [x, y, w, h] of roofs) ctx.fillRect(x, y, w, h);
    ctx.fillRect(430, 430, 14, 170);
    ctx.fillRect(430, 430, 150, 12);
    ctx.fillRect(960, 450, 10, 150);
    ctx.fillRect(900, 450, 90, 10);
    // Dust motes drifting over the yard.
    ctx.fillStyle = 'rgba(255, 240, 200, 0.5)';
    for (const d of game.world.dust) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawYard(game) {
    const ctx = this.ctx;
    const p = LAYOUT.play;
    const w = game.world;
    // Playfield frame.
    ctx.fillStyle = 'rgba(20, 24, 34, 0.18)';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = 'rgba(20, 24, 34, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Dirt under the yard.
    ctx.fillStyle = PALETTE.dirt;
    ctx.fillRect(p.x, YARD.groundY + YARD.groundH, p.w, 720 - YARD.groundY - YARD.groundH - 64);
    // The chasm (BRIDGE): a dark pit between the two banks.
    if (game.mode === 'bridge') {
      const gx0 = BRIDGE.gapLeft;
      const gx1 = BRIDGE.gapRight;
      ctx.fillStyle = '#241a12';
      ctx.fillRect(gx0, YARD.groundY, gx1 - gx0, 720 - YARD.groundY - 64);
      ctx.fillStyle = '#120c07';
      ctx.beginPath();
      ctx.moveTo(gx0, YARD.groundY);
      ctx.lineTo(gx0 + 18, YARD.groundY + 26);
      ctx.lineTo(gx0 + 6, YARD.groundY + 52);
      ctx.lineTo(gx0 + 22, YARD.groundY + 76);
      ctx.lineTo(gx1 - 22, YARD.groundY + 76);
      ctx.lineTo(gx1 - 6, YARD.groundY + 52);
      ctx.lineTo(gx1 - 18, YARD.groundY + 26);
      ctx.lineTo(gx1, YARD.groundY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠ THE GAP — 12 m', (gx0 + gx1) / 2, YARD.groundY + 42);
    }
    // Ground slabs, one per slab the world built, with hazard stripes.
    for (const slab of w.groundSlabs) {
      ctx.fillStyle = PALETTE.ground;
      ctx.fillRect(slab.x, YARD.groundY, slab.w, YARD.groundH);
      ctx.fillStyle = PALETTE.groundTop;
      ctx.fillRect(slab.x, YARD.groundY, slab.w, 6);
      for (let x = slab.x; x < slab.x + slab.w; x += 28) {
        ctx.fillStyle = (Math.floor((x - slab.x) / 28) % 2 === 0) ? PALETTE.hazard : '#20242e';
        ctx.beginPath();
        ctx.moveTo(x, YARD.groundY + YARD.groundH);
        ctx.lineTo(x + 14, YARD.groundY + YARD.groundH);
        ctx.lineTo(x + 28, YARD.groundY + YARD.groundH + 12);
        ctx.lineTo(x + 14, YARD.groundY + YARD.groundH + 12);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Height ruler on the playfield's left edge: 5 m, 10 m, 15 m, 20 m.
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let m = 5; m <= 20; m += 5) {
      const y = YARD.groundY - m * PX_PER_M;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.moveTo(p.x + 2, y);
      ctx.lineTo(p.x + 14, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText(`${m} m`, p.x + 18, y);
    }
    // Star height marker (TOWER only).
    if (game.mode === 'tower') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText('★ 23 m', p.x + 18, YARD.star.y);
    }
    // Wind streaks: thin lines blowing across the sky while the wind blows.
    if (w.wind !== 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      const dir = Math.sign(w.wind);
      for (let i = 0; i < 8; i++) {
        const sx = ((w.time * 90 * dir + i * 173) % 1100 + 1100) % 1100 + 90;
        const sy = 90 + i * 42;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 34 * dir, sy);
        ctx.stroke();
      }
    }
  }

  _drawCrane(game) {
    const ctx = this.ctx;
    const pivot = YARD.cranePivot;
    // Mast at the playfield's right edge and the jib across the top.
    ctx.fillStyle = PALETTE.crane;
    ctx.fillRect(1088, 56, 16, 120);
    ctx.fillRect(300, 58, 804, 14);
    ctx.fillStyle = PALETTE.craneDark;
    ctx.fillRect(300, 58, 804, 4);
    // Diagonal support cables from the mast top to the jib.
    ctx.strokeStyle = '#7a5b12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1096, 60);
    ctx.lineTo(760, 72);
    ctx.moveTo(1096, 60);
    ctx.lineTo(980, 72);
    ctx.moveTo(1096, 60);
    ctx.lineTo(420, 72);
    ctx.stroke();
    // Counterweight block on the jib's right end.
    ctx.fillStyle = '#8a8f98';
    ctx.fillRect(1078, 72, 26, 26);
    // Operator cab under the jib.
    ctx.fillStyle = '#2b2f3a';
    ctx.fillRect(1052, 72, 24, 20);
    ctx.fillStyle = '#9fd8ef';
    ctx.fillRect(1056, 75, 16, 10);
    // The pivot trolley the chain hangs from, at top-centre.
    ctx.fillStyle = '#20242e';
    ctx.fillRect(pivot.x - 10, pivot.y - 12, 20, 12);
    ctx.fillStyle = PALETTE.crane;
    ctx.fillRect(pivot.x - 14, pivot.y - 16, 28, 6);
  }

  _drawStar(game) {
    const ctx = this.ctx;
    const s = YARD.star;
    const w = game.world;
    const pulse = 1 + Math.sin(w.time * 3) * 0.06;
    const flash = w.starFlash > 0 ? 1 + w.starFlash * 0.8 : 1;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(pulse * flash, pulse * flash);
    ctx.fillStyle = PALETTE.starGlow;
    ctx.beginPath();
    ctx.arc(0, 0, s.r + 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = w.starReached ? '#fff3a0' : PALETTE.star;
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s.r : s.r * 0.45;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5c3d00';
    ctx.fillText('STAR', s.x, s.y + s.r + 16);
  }

  /** The flag on the far bank (BRIDGE mode): pole, waving flag, label. */
  _drawFlag(game) {
    const ctx = this.ctx;
    const f = BRIDGE.flag;
    const w = game.world;
    const wave = Math.sin(w.time * 5) * 4;
    // Pole.
    ctx.fillStyle = '#5c3d00';
    ctx.fillRect(f.x - 2, YARD.groundY - 72, 4, 72);
    // Flag: green when reached, red before.
    ctx.fillStyle = w.flagReached ? '#7ddc5f' : '#e5534b';
    ctx.beginPath();
    ctx.moveTo(f.x + 2, YARD.groundY - 72);
    ctx.lineTo(f.x + 44, YARD.groundY - 62 + wave);
    ctx.lineTo(f.x + 2, YARD.groundY - 50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7d1f1a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Glow when reached.
    if (w.flagReached) {
      ctx.fillStyle = 'rgba(125, 220, 95, 0.25)';
      ctx.beginPath();
      ctx.arc(f.x, YARD.groundY - 60, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5c3d00';
    ctx.fillText('FLAG', f.x + 22, YARD.groundY - 84);
  }

  /** The bridge cart: a bed on two wheels, drawn like the parts. */
  _drawCart(game) {
    const ctx = this.ctx;
    const cart = game.world.cart;
    if (!cart) return;
    for (const body of cart.bodies) {
      const isWheel = body.circleRadius !== undefined;
      ctx.save();
      ctx.translate(body.position.x, body.position.y);
      ctx.rotate(body.angle);
      if (isWheel) {
        const r = body.circleRadius;
        ctx.fillStyle = '#3d3d46';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#15151a';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#c8ccd4';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8a8f98';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
          ctx.stroke();
        }
      } else {
        // Bed: a yellow cart bed with a hazard stripe.
        ctx.fillStyle = '#ffc93d';
        ctx.beginPath();
        ctx.roundRect(-60, -8, 120, 16, 4);
        ctx.fill();
        ctx.strokeStyle = '#8a5a1d';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#20242e';
        ctx.fillRect(-60, -2, 120, 4);
      }
      ctx.restore();
    }
  }

  // ---- parts and ball ------------------------------------------------------

  _drawParts(game) {
    const ctx = this.ctx;
    for (const part of game.world.parts) {
      for (const body of part.bodies) {
        this._drawBody(game, part.kind, body);
      }
      if (part.kind === 'rope' && part.anchor) {
        // The anchor bolt the rope hangs from.
        ctx.fillStyle = '#20242e';
        ctx.beginPath();
        ctx.arc(part.anchor.x, part.anchor.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawBody(game, kind, body) {
    const ctx = this.ctx;
    const def = PARTS[kind] || PARTS.block;
    const { x, y } = body.position;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(body.angle);
    if (kind === 'wheel') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.edge;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a8f98';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
        ctx.stroke();
      }
    } else if (kind === 'balloon') {
      // String first, then the balloon.
      ctx.strokeStyle = '#5c3d00';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(0, 34);
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-7, -8, 6, 9, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.moveTo(-5, 20);
      ctx.lineTo(5, 20);
      ctx.lineTo(0, 27);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'bomb') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(-6, -7, 5, 0, Math.PI * 2);
      ctx.fill();
      // Fuse with a live spark.
      ctx.strokeStyle = '#8a6a3d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.quadraticCurveTo(8, -28, 14, -24);
      ctx.stroke();
      const flick = 3 + Math.sin(game.world.time * 17) * 1.5;
      ctx.fillStyle = '#ffb13d';
      ctx.beginPath();
      ctx.arc(14, -24, flick, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'rope') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.edge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // Beam or block: a chunky rectangle with grain/rivets and a dark edge.
      const w = def.w;
      const h = def.h;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 4);
      ctx.fill();
      ctx.strokeStyle = def.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (kind === 'beam') {
        ctx.strokeStyle = def.dark;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 8, -h / 4);
        ctx.lineTo(w / 2 - 8, -h / 4);
        ctx.moveTo(-w / 2 + 8, h / 4);
        ctx.lineTo(w / 2 - 8, h / 4);
        ctx.stroke();
        ctx.fillStyle = def.dark;
        ctx.beginPath();
        ctx.arc(-w / 2 + 10, 0, 2.5, 0, Math.PI * 2);
        ctx.arc(w / 2 - 10, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Steel block: rivets and a brushed band.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 8);
        ctx.fillStyle = def.dark;
        for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.beginPath();
          ctx.arc(rx * (w / 2 - 8), ry * (h / 2 - 8), 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawBall(game) {
    const ctx = this.ctx;
    const w = game.world;
    const pivot = YARD.cranePivot;
    const ball = w.ball.position;
    // Chain links from the pivot to the ball.
    const dx = ball.x - pivot.x;
    const dy = ball.y - pivot.y;
    const len = Math.hypot(dx, dy);
    const n = Math.max(2, Math.floor(len / 16));
    ctx.fillStyle = '#3a3f4a';
    for (let i = 1; i < n; i++) {
      const t = i / n;
      ctx.beginPath();
      ctx.arc(pivot.x + dx * t, pivot.y + dy * t, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#20242e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
    // The ball: dark steel with a hazard band and a highlight.
    ctx.fillStyle = '#2b2f3a';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, YARD.ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#15171d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(w.ball.angle);
    ctx.fillStyle = PALETTE.hazard;
    ctx.fillRect(-YARD.ballR, -5, YARD.ballR * 2, 10);
    ctx.fillStyle = '#20242e';
    for (let x = -YARD.ballR; x < YARD.ballR; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, -5);
      ctx.lineTo(x + 8, -5);
      ctx.lineTo(x + 16, 5);
      ctx.lineTo(x + 8, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(ball.x - 11, ball.y - 12, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawParticles(game) {
    const ctx = this.ctx;
    for (const p of game.world.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  _drawGhost(game) {
    const input = game.input;
    if (!input.mouse.inside || input.deleteMode) return;
    if (!input.ghostValid(game)) return;
    const ctx = this.ctx;
    const def = PARTS[input.selected];
    const { x, y } = input.mouse;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(x, y);
    ctx.rotate(input.angle);
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    if (def.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, def.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (input.selected === 'rope') {
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 150);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- HUD: dense but tidy -------------------------------------------------

  _panel(x, y, w, h, title) {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (title) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 12px ' + FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, x + 10, y + 14);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 26);
      ctx.lineTo(x + w - 10, y + 26);
      ctx.stroke();
    }
  }

  _drawTopBar(game) {
    const ctx = this.ctx;
    const bar = LAYOUT.topBar;
    const w = game.world;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏗 TUMBLEWORKS', 14, 25);
    // Centre stats: score, height/cart distance, parts, goal status.
    const score = w.computeScore();
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(`SCORE  ${score.total}`, 430, 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    if (game.mode === 'bridge') {
      ctx.fillText(`CART  ${w.cartDistanceM().toFixed(1)} m`, 430, 36);
    } else {
      ctx.fillText(`HEIGHT  ${w.maxHeightM.toFixed(1)} m`, 430, 36);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText(`PARTS  ${w.parts.length}/${BUDGET}`, 640, 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    if (game.mode === 'bridge') {
      ctx.fillText(w.flagReached ? '⚑ FLAG REACHED' : '⚑ flag at 32 m', 640, 36);
    } else {
      ctx.fillText(w.starReached ? '★ STAR REACHED' : '★ star at 23 m', 640, 36);
    }
    // Mode tabs: TOWER / BRIDGE.
    for (const b of topBarButtons()) {
      const active = game.mode === b.mode;
      ctx.fillStyle = active ? PALETTE.accent : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = active ? 2 : 1;
      ctx.stroke();
      ctx.fillStyle = active ? '#241a00' : PALETTE.muted;
      ctx.font = 'bold 12px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 17);
    }
    // Right: mode + best.
    const mode = game.screen === 'test' ? (game.mode === 'bridge' ? 'CROSSING…' : 'TESTING…') : 'BUILD';
    ctx.fillStyle = game.screen === 'test' ? PALETTE.red : PALETTE.green;
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(mode, 1010, 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText(`BEST  ${game.best}`, 1010, 36);
    ctx.fillStyle = game.sfx.muted ? PALETTE.red : PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText(game.sfx.muted ? '🔇 MUTED (M)' : '🔊 SOUND (M)', 1266, 25);
  }

  _goalDone(game, goal) {
    const w = game.world;
    switch (goal.id) {
      case 'star': return w.starReached;
      case 'survive': return game.screen === 'test' && w.survived();
      case 'intact10': return w.intactParts() >= 10;
      case 'intact8': return w.intactParts() >= 8;
      case 'height': return w.maxHeightM >= 8;
      case 'flag': return w.flagReached;
      case 'cross': return w.cartCrossed;
      case 'span': return w.bridgeSpanM() >= 10;
      case 'wheels': return w.parts.some((p) => p.kind === 'wheel');
      case 'bomb': return w.bombsUsed > 0;
      default: return false;
    }
  }

  _drawGoals(game) {
    const ctx = this.ctx;
    const p = LAYOUT.goals;
    const goals = game.mode === 'bridge' ? GOALS_BRIDGE : GOALS_TOWER;
    this._panel(p.x, p.y, p.w, 250, '☑ GOALS');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    goals.forEach((goal, i) => {
      const y = p.y + 48 + i * 34;
      const done = this._goalDone(game, goal);
      ctx.fillStyle = done ? PALETTE.green : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(p.x + 10, y - 9, 18, 18, 4);
      ctx.fill();
      if (done) {
        ctx.fillStyle = '#12300e';
        ctx.font = 'bold 13px ' + FONT;
        ctx.fillText('✓', p.x + 14, y + 1);
      }
      ctx.fillStyle = done ? PALETTE.green : PALETTE.text;
      ctx.font = 'bold 12px ' + FONT;
      ctx.fillText(goal.label, p.x + 34, y - 2);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '10px ' + FONT;
      ctx.fillText(goal.hint, p.x + 34, y + 11);
    });
    // How-to, under the goals.
    const h = LAYOUT.howto;
    this._panel(h.x, h.y, h.w, h.h, '❓ HOW TO PLAY');
    const lines = [
      '1. Pick a part below,',
      '   click the yard.',
      '2. R rotates.',
      '   Right-click removes.',
      '3. TOWER: reach the',
      '   STAR, then TEST.',
      '   BRIDGE: build over',
      '   the gap, LAUNCH.',
      '4. S slow-mo, W wind.',
      '   Space test, L launch.',
    ];
    ctx.fillStyle = PALETTE.text;
    ctx.font = '12px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, h.x + 10, h.y + 38 + i * 17);
    });
    // Scene presets, under the how-to.
    this._drawScene(game);
  }

  /** The SCENE panel: one-click demo builds (Tower / Bridge / Car / Empty). */
  _drawScene(game) {
    const ctx = this.ctx;
    const panel = LAYOUT.scene;
    this._panel(panel.x, panel.y, panel.w, panel.h, '🎬 SCENE');
    for (const b of sceneButtons()) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
  }

  _drawSide(game) {
    const ctx = this.ctx;
    const p = LAYOUT.side;
    const w = game.world;
    // Parts inventory.
    this._panel(p.x, p.y, p.w, 236, '🧰 PARTS');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    PART_ORDER.forEach((kind, i) => {
      const def = PARTS[kind];
      const used = w.parts.filter((pt) => pt.kind === kind).length;
      const y = p.y + 46 + i * 30;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.roundRect(p.x + 10, y - 8, 22, 16, 3);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 11px ' + FONT;
      ctx.fillText(def.name, p.x + 38, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '11px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(`× ${used}`, p.x + p.w - 10, y);
      ctx.textAlign = 'left';
    });
    // Physics stats, plus wind and slow-mo readouts.
    this._panel(p.x, p.y + 248, p.w, 200, '⚙ PHYSICS');
    const bodies = w.parts.reduce((n, pt) => n + pt.bodies.length, 0);
    const ballSpeed = Math.hypot(w.ball.velocity.x, w.ball.velocity.y);
    const cartSpeed = w.cart ? Math.hypot(w.cart.bed.velocity.x, w.cart.bed.velocity.y) : 0;
    const windText = w.wind === 0 ? 'calm' : (w.wind > 0 ? `→ ${w.wind} m/s` : `← ${Math.abs(w.wind)} m/s`);
    const rows = game.mode === 'bridge' ? [
      ['Bodies', `${bodies}`],
      ['Cart speed', `${(cartSpeed * 60 / PX_PER_M).toFixed(1)} m/s`],
      ['Cart dist', `${w.cartDistanceM().toFixed(1)} m`],
      ['Collapsed', `${w.collapsedParts()}`],
      ['Intact', `${w.intactParts()}/${w.parts.length}`],
      ['Wind [W]', windText],
      ['Slow-mo [S]', game.slowmo ? 'ON ×0.35' : 'off'],
    ] : [
      ['Bodies', `${bodies}`],
      ['Ball speed', `${(ballSpeed * 60 / PX_PER_M).toFixed(1)} m/s`],
      ['Ball hits', `${w.ballHits}`],
      ['Collapsed', `${w.collapsedParts()}`],
      ['Intact', `${w.intactParts()}/${w.parts.length}`],
      ['Wind [W]', windText],
      ['Slow-mo [S]', game.slowmo ? 'ON ×0.35' : 'off'],
    ];
    ctx.font = '12px ' + FONT;
    rows.forEach(([k, v], i) => {
      const y = p.y + 286 + i * 20;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(k, p.x + 10, y);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'right';
      ctx.fillText(v, p.x + p.w - 10, y);
      ctx.textAlign = 'left';
    });
    // Test status.
    this._panel(p.x, p.y + 460, p.w, 140, '🧪 TEST');
    ctx.font = '12px ' + FONT;
    const status = game.mode === 'bridge' ? (
      !w.testing
        ? ['Status: BUILDING', 'Press LAUNCH when ready.', '', 'The cart drives for', 'the FLAG. Mind the gap.']
        : [`Status: CROSSING ${w.testTime.toFixed(1)}s / ${9}s`, `Cart: ${w.cartDistanceM().toFixed(1)} m`, '', 'Slow-mo (S) helps', 'you watch the span.']
    ) : (
      !w.testing
        ? ['Status: BUILDING', 'Press TEST when ready.', '', 'The ball waits on', 'its crane. The quake', 'comes with it.']
        : [`Status: TESTING ${w.testTime.toFixed(1)}s / ${9}s`, `Settle: ${w.settledT.toFixed(1)}s`, '', 'LAUNCH (L) shoves', 'a wheeled build.', 'Hold on tight.']
    );
    status.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? (w.testing ? PALETTE.red : PALETTE.green) : PALETTE.text;
      ctx.fillText(line, p.x + 10, p.y + 500 + i * 17);
    });
  }

  _drawToolbar(game) {
    const ctx = this.ctx;
    const bar = LAYOUT.toolbar;
    ctx.fillStyle = PALETTE.toolbar;
    ctx.beginPath();
    ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const input = game.input;
    const w = game.world;
    for (const b of toolbarButtons(game.mode)) {
      const isPart = b.id.startsWith('part:');
      const selected = isPart && input.selected === b.kind;
      const isTest = b.id === 'test';
      const testDisabled = isTest && (w.testing || (game.mode === 'tower' && w.parts.length === 0));
      ctx.fillStyle = selected ? 'rgba(255, 201, 61, 0.25)' : 'rgba(255,255,255,0.07)';
      if (isTest) ctx.fillStyle = testDisabled ? 'rgba(255,255,255,0.08)' : '#c93d2e';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.accent : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = selected ? 2.5 : 1;
      ctx.stroke();
      if (isPart) {
        const def = PARTS[b.kind];
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.roundRect(b.x + 6, b.y + 11, 16, 16, 3);
        ctx.fill();
      }
      ctx.fillStyle = testDisabled ? PALETTE.muted : PALETTE.text;
      ctx.font = 'bold 12px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2 + (isPart ? 8 : 0), b.y + 13);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '10px ' + FONT;
      ctx.fillText(`[${b.key}] ${b.sub}`, b.x + b.w / 2 + (isPart ? 8 : 0), b.y + 28);
    }
    // LAUNCH appears during a TOWER test, at the toolbar's right end.
    if (w.testing && game.mode === 'tower') {
      const lb = { x: bar.x + bar.w - 108, y: bar.y + 5, w: 100, h: 38 };
      ctx.fillStyle = '#2e7dc9';
      ctx.beginPath();
      ctx.roundRect(lb.x, lb.y, lb.w, lb.h, 6);
      ctx.fill();
      ctx.strokeStyle = '#9fd8ef';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('🚀 LAUNCH', lb.x + lb.w / 2, lb.y + 13);
      ctx.font = '10px ' + FONT;
      ctx.fillText('[L] shove it', lb.x + lb.w / 2, lb.y + 28);
    }
  }

  _drawBottomBar(game) {
    const ctx = this.ctx;
    const bar = LAYOUT.bottomBar;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    // Foreman dialogue.
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath();
    ctx.roundRect(12, bar.y + 10, 92, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👷 FOREMAN', 58, bar.y + 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '14px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(game.tip, 116, bar.y + 28);
    // Controls strip, right-aligned.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('Click place · R rotate · Right-click delete · Space TEST/LAUNCH · L launch · S slow-mo · W wind · M mute', 1268, bar.y + 28);
  }

  _drawCallouts(game) {
    const ctx = this.ctx;
    const w = game.world;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (w.starFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, w.starFlash);
      ctx.font = 'bold 34px ' + FONT;
      ctx.fillStyle = '#5c3d00';
      ctx.fillText('★ STAR REACHED! ★', 641, 161);
      ctx.fillStyle = PALETTE.star;
      ctx.fillText('★ STAR REACHED! ★', 640, 160);
      ctx.restore();
    }
    if (w.flagFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, w.flagFlash);
      ctx.font = 'bold 34px ' + FONT;
      ctx.fillStyle = '#12300e';
      ctx.fillText('⚑ FLAG REACHED! ⚑', 641, 161);
      ctx.fillStyle = '#7ddc5f';
      ctx.fillText('⚑ FLAG REACHED! ⚑', 640, 160);
      ctx.restore();
    }
    if (game.screen === 'test' && w.testTime < 1.2) {
      ctx.font = 'bold 30px ' + FONT;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(game.mode === 'bridge' ? '🚀 LAUNCH! GO, CART, GO!' : '💥 TEST! HOLD ON!', 641, 301);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(game.mode === 'bridge' ? '🚀 LAUNCH! GO, CART, GO!' : '💥 TEST! HOLD ON!', 640, 300);
    }
  }

  // ---- screens -------------------------------------------------------------

  _drawTitle(game) {
    const ctx = this.ctx;
    // Dim the yard behind the title.
    ctx.fillStyle = 'rgba(20, 16, 28, 0.45)';
    ctx.fillRect(0, 0, 1280, 720);
    // Title panel.
    ctx.fillStyle = 'rgba(20, 24, 34, 0.92)';
    ctx.beginPath();
    ctx.roundRect(290, 88, 700, 496, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('🏗 TUMBLEWORKS', 640, 162);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Build It, Break It', 640, 214);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    ctx.fillText('A 2D physics sandbox. Stack a tower to the STAR,', 640, 254);
    ctx.fillText('or bridge the gap and drive the cart to the FLAG.', 640, 278);
    // How-to, three columns.
    const cols = [
      ['① BUILD', 'Pick parts, click', 'the yard to place.', 'R rotates.'],
      ['② TEST', 'Space: ball in', 'Tower, cart in', 'Bridge. Quake too.'],
      ['③ SCORE', 'Star, flag, height,', 'distance, intact', 'parts — all count.'],
    ];
    cols.forEach(([h, ...lines], i) => {
      const x = 400 + i * 180;
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 15px ' + FONT;
      ctx.fillText(h, x, 322);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '13px ' + FONT;
      lines.forEach((line, j) => ctx.fillText(line, x, 348 + j * 20));
    });
    // Best score.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '14px ' + FONT;
    ctx.fillText(game.best > 0 ? `BEST SCORE: ${game.best}` : 'No best score yet — be the first.', 640, 432);
    // Mode buttons: TOWER or BRIDGE.
    for (const b of screenButtons('title')) {
      const hover = game.input.mouse.x >= b.x && game.input.mouse.x <= b.x + b.w &&
        game.input.mouse.y >= b.y && game.input.mouse.y <= b.y + b.h;
      ctx.fillStyle = hover ? '#e8a91c' : PALETTE.accent;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.fillStyle = '#241a00';
      ctx.font = 'bold 22px ' + FONT;
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 29);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText('Mouse + keyboard · sound on for the full crash · 1 TOWER · 2 BRIDGE', 640, 574);
  }

  _drawResult(game) {
    const ctx = this.ctx;
    const r = game.result;
    if (!r) return;
    ctx.fillStyle = 'rgba(20, 16, 28, 0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    const style = GRADE_STYLE[r.grade];
    // Panel.
    ctx.fillStyle = 'rgba(20, 24, 34, 0.95)';
    ctx.beginPath();
    ctx.roundRect(300, 44, 680, 600, 16);
    ctx.fill();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Grade medal.
    ctx.fillStyle = style.color;
    ctx.beginPath();
    ctx.arc(640, 118, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#241a00';
    ctx.font = 'bold 52px ' + FONT;
    ctx.fillText(r.grade, 640, 120);
    ctx.fillStyle = style.color;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(r.gradeTitle, 640, 182);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '14px ' + FONT;
    ctx.fillText(r.gradeBlurb, 640, 208);
    // Score line.
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(`SCORE  ${r.score}`, 640, 246);
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '14px ' + FONT;
    ctx.fillText(r.isNewBest ? `★ NEW BEST! (was ${r.prevBest})` : `Best: ${r.best}`, 640, 272);
    // Stats grid, two columns — the rows depend on the mode.
    const stats = r.mode === 'bridge' ? [
      ['Cart distance', `${r.cartDistanceM.toFixed(1)} m`],
      ['Flag reached', r.flagReached ? '⚑ YES (+500)' : 'no'],
      ['Parts intact', `${r.partsIntact} / ${r.partsPlaced}`],
      ['Parts collapsed', `${r.collapsed}`],
      ['Bombs set off', `${r.bombsUsed}`],
      ['Test time', `${r.testSeconds.toFixed(1)} s`],
      ['Crossed the gap', r.cartCrossed ? 'YES' : 'no'],
      ['Survived', r.survived ? 'YES' : 'no'],
    ] : [
      ['Max height', `${r.heightM.toFixed(1)} m`],
      ['Parts intact', `${r.partsIntact} / ${r.partsPlaced}`],
      ['Parts collapsed', `${r.collapsed}`],
      ['Ball hits taken', `${r.ballHits}`],
      ['Bombs set off', `${r.bombsUsed}`],
      ['Test time', `${r.testSeconds.toFixed(1)} s`],
      ['Star reached', r.starReached ? '★ YES (+500)' : 'no'],
      ['Survived', r.survived ? 'YES (+150)' : 'no'],
    ];
    ctx.textAlign = 'left';
    stats.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 360 + col * 330;
      const y = 306 + row * 26;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '13px ' + FONT;
      ctx.fillText(k, x, y);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(v, x + 280, y);
      ctx.textAlign = 'left';
    });
    // What happened.
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('📋 WHAT HAPPENED', 360, 428);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(360, 440);
    ctx.lineTo(920, 440);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '12px ' + FONT;
    const log = r.log.length ? r.log : [{ text: 'Nothing happened — the yard stayed quiet.' }];
    log.slice(-6).forEach((entry, i) => {
      ctx.fillText(`• ${entry.text}`, 360, 460 + i * 18);
    });
    // Buttons.
    for (const b of screenButtons('result')) {
      const hover = game.input.mouse.x >= b.x && game.input.mouse.x <= b.x + b.w &&
        game.input.mouse.y >= b.y && game.input.mouse.y <= b.y + b.h;
      ctx.fillStyle = b.id === 'rebuild' ? (hover ? '#e8a91c' : PALETTE.accent) : (hover ? '#3a4356' : '#2b3140');
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.fillStyle = b.id === 'rebuild' ? '#241a00' : PALETTE.text;
      ctx.font = 'bold 18px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 27);
    }
  }
}
