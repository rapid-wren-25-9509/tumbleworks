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
 * Set up a screenshot scene. For 'collapse' the test is started and the
 * engine is stepped until the ball is mid-swing through the tower, then the
 * game is frozen so the frame holds. Returns the number of steps run.
 */
export function setupShot(game, name) {
  game.world.clearAll();
  if (name === 'title') {
    buildDemoTower(game);
    game.screen = 'title';
    return 0;
  }
  if (name === 'build') {
    buildPlayTower(game);
    game.screen = 'build';
    game.input.selected = 'beam';
    game.input.mouse = { x: 760, y: 300, down: false, inside: true };
    return 0;
  }
  if (name === 'collapse') {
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
  if (name === 'result') {
    buildStarTower(game);
    game.screen = 'test';
    game.world.startTest();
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
  } catch (err) {
    report.checks.push({ name: 'no exception', ok: false, detail: String(err && err.stack || err) });
    report.pass = false;
  }
  const el = document.getElementById('selftest');
  if (el) el.textContent = JSON.stringify(report);
  window.__selftest = report;
  return report;
}
