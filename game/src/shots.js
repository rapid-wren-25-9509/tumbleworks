// Scripted scenes for screenshots (?shot=title|build|collapse|result) and the
// headless self-test (?selftest=1). Every scene is built from the game's own
// public API (place parts, start the test, step the engine), so a screenshot
// is a real render of the game's own code, never a staged image.

import { YARD, STEP } from './config.js';
import { createPart } from './parts.js';
import { computeGrade } from './results.js';

/** Place a part through the game's own placement path. */
function place(game, kind, x, y, angle = 0) {
  const part = createPart(kind, x, y, angle);
  game.world.placePart(part);
  return part;
}

/** Step the engine `n` fixed steps. */
function stepN(game, n) {
  for (let i = 0; i < n; i++) game.world.step(STEP);
}

/**
 * The demo tower behind the title screen: a stable pyramid of steel blocks
 * and wooden beams with a wheel cart at its foot.
 */
export function buildDemoTower(game) {
  const g = YARD.groundY;
  const cx = 560;
  // Base row: three steel blocks.
  place(game, 'block', cx - 60, g - 28);
  place(game, 'block', cx, g - 28);
  place(game, 'block', cx + 60, g - 28);
  // Beam platform across the base.
  place(game, 'beam', cx, g - 66);
  // Second row: two blocks, then a beam, then one block, then a beam.
  place(game, 'block', cx - 30, g - 112);
  place(game, 'block', cx + 30, g - 112);
  place(game, 'beam', cx, g - 150);
  place(game, 'block', cx, g - 196);
  place(game, 'beam', cx, g - 234);
  // A wheel cart parked at the foot.
  place(game, 'wheel', cx - 170, g - 26);
  place(game, 'beam', cx - 170, g - 62);
  stepN(game, 90);
}

/**
 * A half-built tower for the build shot: a tower climbing toward the star,
 * a wheel on the ground, a balloon lifting a beam.
 */
export function buildPlayTower(game) {
  const g = YARD.groundY;
  const cx = 600;
  place(game, 'block', cx - 60, g - 28);
  place(game, 'block', cx, g - 28);
  place(game, 'block', cx + 60, g - 28);
  place(game, 'beam', cx, g - 66);
  place(game, 'block', cx - 30, g - 112);
  place(game, 'block', cx + 30, g - 112);
  place(game, 'beam', cx, g - 150);
  place(game, 'block', cx, g - 196);
  place(game, 'beam', cx, g - 234);
  place(game, 'block', cx - 30, g - 280);
  place(game, 'block', cx + 30, g - 280);
  place(game, 'beam', cx, g - 318);
  place(game, 'wheel', cx - 180, g - 26);
  place(game, 'balloon', cx + 200, g - 200);
  stepN(game, 60);
}

/**
 * A tall tower that reaches the star, for the collapse shot and the goal
 * test: a 3-wide base narrowing to a single column of blocks and beams.
 * Returns true when the star was touched during the settle.
 */
export function buildStarTower(game) {
  const g = YARD.groundY;
  const cx = 640;
  place(game, 'block', cx - 60, g - 28);
  place(game, 'block', cx, g - 28);
  place(game, 'block', cx + 60, g - 28);
  place(game, 'beam', cx, g - 66);
  place(game, 'block', cx - 30, g - 112);
  place(game, 'block', cx + 30, g - 112);
  place(game, 'beam', cx, g - 150);
  place(game, 'block', cx, g - 196);
  place(game, 'beam', cx, g - 234);
  place(game, 'block', cx, g - 280);
  place(game, 'beam', cx, g - 318);
  place(game, 'block', cx, g - 364);
  place(game, 'beam', cx, g - 402);
  place(game, 'block', cx, g - 448);
  stepN(game, 120);
  return game.world.starReached;
}

/**
 * A pre-built bridge across the chasm: six deck beams with a 22 px overlap
 * at the seams, welded into one rigid span and bolted to both banks. The
 * welds are what keep it standing: unwelded beams slide off the banks and
 * the cart falls through (found by the self-test). The player can delete
 * any beam — its welds go with it — and build their own bridge instead.
 * 6 parts.
 */
export function buildPresetBridge(game) {
  const g = YARD.groundY;
  const w = game.world;
  // Deck beams, overlapping 22 px at the seams, ends resting on the banks.
  const b1 = place(game, 'beam', 530, g - 8);
  const b2 = place(game, 'beam', 620, g - 8);
  const b3 = place(game, 'beam', 710, g - 8);
  const b4 = place(game, 'beam', 800, g - 8);
  const b5 = place(game, 'beam', 890, g - 8);
  const b6 = place(game, 'beam', 980, g - 8);
  // Weld the seams: TWO welds per seam (top and bottom of the overlap).
  // One weld per seam is a hinge — the deck folded at the joints under the
  // cart (found by the self-test: 2 beams collapsed). Two welds 14 px apart
  // make the joint rigid, so the six beams act as one span.
  const beams = [b1, b2, b3, b4, b5, b6].map((p) => p.bodies[0]);
  for (let i = 0; i < beams.length - 1; i++) {
    w.weldBodies(beams[i], { x: 56, y: -7 }, beams[i + 1], { x: -56, y: -7 }, 22);
    w.weldBodies(beams[i], { x: 56, y: 7 }, beams[i + 1], { x: -56, y: 7 }, 22);
  }
  // Bolt the deck's ends to the banks (one point each end is enough once
  // the seams are rigid: the span cannot pivot around two far-apart points).
  w.weldToPoint(beams[0], { x: -56, y: 0 }, 474, g - 8);
  w.weldToPoint(beams[5], { x: 56, y: 0 }, 1036, g - 8);
  stepN(game, 90);
}

/**
 * A wheeled cart build: a beam bed on two wheels with a block on top.
 * Works in either mode — launch it with L in TOWER, or drive it in BRIDGE.
 */
export function buildPresetCar(game) {
  const g = YARD.groundY;
  const cx = 420;
  place(game, 'wheel', cx - 42, g - 20);
  place(game, 'wheel', cx + 42, g - 20);
  place(game, 'beam', cx, g - 46);
  place(game, 'block', cx, g - 82);
  stepN(game, 60);
}

/**
 * Apply a scene preset: clears the yard, switches mode where the preset
 * needs one, and builds the demo. Returns the number of parts placed.
 */
export function applyPreset(game, name) {
  if (name === 'tower') {
    game.setMode('tower');
    buildStarTower(game);
  } else if (name === 'bridge') {
    game.setMode('bridge');
    buildPresetBridge(game);
  } else if (name === 'car') {
    game.world.clearAll();
    buildPresetCar(game);
  } else if (name === 'empty') {
    game.world.clearAll();
  } else {
    return 0;
  }
  game.log('preset', `Preset: ${name.toUpperCase()} placed (${game.world.parts.length} parts)`);
  return game.world.parts.length;
}

/**
 * Set up a screenshot scene. For 'collapse' the test is started and the
 * engine is stepped until the ball is mid-swing through the tower, then the
 * game is frozen so the frame holds. For 'bridge' the cart is launched and
 * the engine is stepped until it is mid-crossing. Returns the steps run.
 */
export function setupShot(game, name) {
  game.world.clearAll();
  if (name === 'title') {
    game.setMode('tower');
    buildDemoTower(game);
    game.screen = 'title';
    return 0;
  }
  if (name === 'build') {
    game.setMode('tower');
    buildPlayTower(game);
    game.screen = 'build';
    game.input.selected = 'beam';
    game.input.mouse = { x: 760, y: 300, down: false, inside: true };
    return 0;
  }
  if (name === 'collapse') {
    game.setMode('tower');
    buildStarTower(game);
    game.screen = 'test';
    game.world.startTest();
    // Step until the ball has swung in and the tower is coming apart:
    // about 1.6 s of test time, or until the first ball hit plus a beat.
    let steps = 0;
    while (steps < 240) {
      game.world.step(STEP);
      steps++;
      if (game.world.ballHits >= 1 && steps > 70) break;
    }
    game.frozen = true;
    return steps;
  }
  if (name === 'bridge') {
    game.setMode('bridge');
    buildPresetBridge(game);
    game.screen = 'build';
    game.world.startBridge();
    game.screen = 'test';
    // Step until the cart is mid-gap on the bridge, then freeze the frame.
    let steps = 0;
    while (steps < 300) {
      game.world.step(STEP);
      steps++;
      const bed = game.world.cart && game.world.cart.bed;
      if (bed && bed.position.x > 700 && steps > 40) break;
    }
    game.frozen = true;
    return steps;
  }
  if (name === 'result') {
    // A bridge run's result screen: it shows the new mode's grade, stats
    // and log. (Falls back to a tower result if the cart never finishes.)
    game.setMode('bridge');
    buildPresetBridge(game);
    game.screen = 'test';
    game.world.startBridge();
    let steps = 0;
    while (!game.world.testDone() && steps < 1200) {
      game.world.step(STEP);
      steps++;
    }
    game.finishTest();
    game.frozen = true;
    return steps;
  }
  return 0;
}

/**
 * The headless self-test: scripted build, TEST run, goal test and grade
 * unit checks. Writes a JSON report into #selftest and returns it.
 * Every check must pass for the build to be trusted.
 */
export function runSelfTest(game) {
  const report = { checks: [], pass: true };
  const check = (name, ok, detail) => {
    report.checks.push({ name, ok: !!ok, detail: detail ?? '' });
    if (!ok) report.pass = false;
  };
  try {
    // 1. A scripted build places parts and the tower stands.
    game.world.clearAll();
    buildPlayTower(game);
    check('build places parts', game.world.parts.length === 14, `${game.world.parts.length} parts`);
    check('tower stands', game.world.maxHeightM > 10, `height ${game.world.maxHeightM.toFixed(1)} m`);

    // 2. TEST runs: the ball swings in, hits the tower, parts collapse.
    const started = game.world.startTest();
    check('test starts', started, '');
    let steps = 0;
    while (!game.world.testDone() && steps < 1200) {
      game.world.step(STEP);
      steps++;
    }
    check('test finishes', game.world.testDone(), `${steps} steps, ${game.world.testTime.toFixed(1)}s`);
    check('ball hit the tower', game.world.ballHits >= 1, `${game.world.ballHits} hits`);
    check('tower collapsed', game.world.collapsedParts() >= 3, `${game.world.collapsedParts()} collapsed`);
    game.finishTest();
    check('result screen shows', game.screen === 'result' && !!game.result, `screen=${game.screen}`);
    check('result has real numbers', game.result && game.result.score > 0 && game.result.heightM > 0,
      `score=${game.result ? game.result.score : '?'}`);

    // 3. Goal test: a tower can reach the star.
    game.rebuild();
    const reached = buildStarTower(game);
    check('star reachable', reached, `starReached=${game.world.starReached} height=${game.world.maxHeightM.toFixed(1)}m`);

    // 4. Grade thresholds, unit-checked directly.
    check('grade S', computeGrade({ starReached: true, intact: 14, score: 1800 }) === 'S', '');
    check('grade A', computeGrade({ starReached: true, intact: 9, score: 900 }) === 'A', '');
    check('grade B via star', computeGrade({ starReached: true, intact: 3, score: 700 }) === 'B', '');
    check('grade B via intact', computeGrade({ starReached: false, intact: 11, score: 600 }) === 'B', '');
    check('grade C', computeGrade({ starReached: false, intact: 4, score: 300 }) === 'C', '');

    // 5. Bomb: a hard knock sets one off.
    game.rebuild();
    const bomb = createPart('bomb', 640, YARD.groundY - 21);
    game.world.placePart(bomb);
    game.world.explodeBomb(bomb.bodies[0]);
    check('bomb explodes', game.world.bombsUsed === 1, `bombsUsed=${game.world.bombsUsed}`);

    // 6. Budget: the 21st part is refused.
    game.rebuild();
    let placed = 0;
    for (let i = 0; i < 22; i++) {
      if (game.tryPlace(300 + (i % 5) * 60, 300 - Math.floor(i / 5) * 60)) placed++;
    }
    check('budget caps at 20', placed === 20, `placed=${placed}`);

    // 7. Mode switch: bridge ground is two slabs with a chasm between them.
    game.setMode('bridge');
    check('bridge mode set', game.mode === 'bridge' && game.world.mode === 'bridge', `mode=${game.mode}`);
    check('bridge ground is two slabs', game.world.groundBodies.length === 2,
      `${game.world.groundBodies.length} slabs`);
    check('bridge ground has a gap', game.world.groundSlabs.length === 2 &&
      game.world.groundSlabs[1].x - (game.world.groundSlabs[0].x + game.world.groundSlabs[0].w) > 200,
      `gap=${game.world.groundSlabs[1].x - (game.world.groundSlabs[0].x + game.world.groundSlabs[0].w)}px`);
    game.setMode('tower');
    check('back to tower ground', game.world.groundBodies.length === 1 && game.mode === 'tower', '');

    // 8. Bridge run: preset bridge, launch the cart, it crosses to the flag.
    game.setMode('bridge');
    const presetParts = applyPreset(game, 'bridge');
    check('bridge preset places 6 parts', presetParts === 6, `${presetParts} parts`);
    check('bridge spans the gap', game.world.bridgeSpanM() >= 10,
      `span=${game.world.bridgeSpanM().toFixed(1)} m`);
    const launched = game.world.startBridge();
    check('cart launches', launched && !!game.world.cart, '');
    let bSteps = 0;
    while (!game.world.testDone() && bSteps < 1200) {
      game.world.step(STEP);
      bSteps++;
    }
    check('bridge test finishes', game.world.testDone(), `${bSteps} steps`);
    check('cart crossed the gap', game.world.cartCrossed || game.world.flagReached,
      `crossed=${game.world.cartCrossed} flag=${game.world.flagReached} dist=${game.world.cartDistanceM().toFixed(1)}m`);
    check('flag reached', game.world.flagReached, `dist=${game.world.cartDistanceM().toFixed(1)}m`);
    game.finishTest();
    check('bridge result shows', game.screen === 'result' && !!game.result && game.result.mode === 'bridge',
      `screen=${game.screen} mode=${game.result ? game.result.mode : '?'}`);
    check('bridge result has real numbers', game.result && game.result.score > 0 && game.result.cartDistanceM > 0,
      `score=${game.result ? game.result.score : '?'} dist=${game.result ? game.result.cartDistanceM.toFixed(1) : '?'}`);

    // 9. Bridge grades, unit-checked directly.
    check('bridge grade S', computeGrade({ mode: 'bridge', flagReached: true, intact: 12, score: 1500 }) === 'S', '');
    check('bridge grade A', computeGrade({ mode: 'bridge', flagReached: true, intact: 7, score: 900 }) === 'A', '');
    check('bridge grade B via flag', computeGrade({ mode: 'bridge', flagReached: true, intact: 3, score: 600 }) === 'B', '');
    check('bridge grade B via intact', computeGrade({ mode: 'bridge', flagReached: false, intact: 9, score: 500 }) === 'B', '');
    check('bridge grade C', computeGrade({ mode: 'bridge', flagReached: false, intact: 4, score: 300 }) === 'C', '');

    // 10. Presets: tower, car and empty.
    game.setMode('tower');
    const towerParts = applyPreset(game, 'tower');
    check('tower preset places 14 parts', towerParts === 14, `${towerParts} parts`);
    check('tower preset reaches the star', game.world.starReached, '');
    game.world.clearAll();
    const carParts = applyPreset(game, 'car');
    check('car preset places 4 parts', carParts === 4, `${carParts} parts`);
    check('car preset has wheels', game.world.parts.some((p) => p.kind === 'wheel'), '');
    const emptyParts = applyPreset(game, 'empty');
    check('empty preset clears the yard', emptyParts === 0 && game.world.parts.length === 0, '');

    // 11. Wind: a balloon drifts with the wind; slow-mo: the world runs slower.
    game.rebuild();
    game.world.wind = 2;
    const balloon = createPart('balloon', 640, 300);
    game.world.placePart(balloon);
    const bx0 = balloon.bodies[0].position.x;
    stepN(game, 60);
    check('wind pushes a balloon', balloon.bodies[0].position.x > bx0 + 10,
      `dx=${(balloon.bodies[0].position.x - bx0).toFixed(1)}px`);
    game.world.wind = 0;
    const t0 = game.world.time;
    game.setSlowmo(true);
    for (let i = 0; i < 60; i++) game._step(STEP * game.timeScale);
    check('slow-mo slows the world', Math.abs((game.world.time - t0) - 0.35) < 0.1,
      `advanced=${(game.world.time - t0).toFixed(2)}s in 60 steps`);
    game.setSlowmo(false);
    check('slow-mo off restores speed', game.timeScale === 1, `timeScale=${game.timeScale}`);
  } catch (err) {
    report.checks.push({ name: 'no exception', ok: false, detail: String(err && err.stack || err) });
    report.pass = false;
  }
  const el = document.getElementById('selftest');
  if (el) el.textContent = JSON.stringify(report);
  window.__selftest = report;
  return report;
}
