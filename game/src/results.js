// The results screen's numbers: the grade (deterministic thresholds from
// config.js), the run stats and the "what happened" log. Pure functions over
// the world's recorded run — no rendering here.

import { GRADES, BRIDGE_GRADES } from './config.js';

/**
 * Grade the run. Thresholds, stated in config.js GRADES / BRIDGE_GRADES:
 *   TOWER — S: star reached, 12+ intact, score 1500+
 *           A: star reached, 8+ intact
 *           B: star reached, or 10+ intact
 *           C: anything else
 *   BRIDGE — S: flag reached, 10+ intact, score 1200+
 *            A: flag reached, 6+ intact
 *            B: flag reached, or 8+ intact
 *            C: anything else
 * `mode` defaults to tower, so the old tower-only calls still grade the same.
 */
export function computeGrade({ mode = 'tower', starReached, flagReached, intact, score }) {
  if (mode === 'bridge') {
    if (flagReached && intact >= BRIDGE_GRADES.S.minIntact && score >= BRIDGE_GRADES.S.minScore) return 'S';
    if (flagReached && intact >= BRIDGE_GRADES.A.minIntact) return 'A';
    if (flagReached || intact >= BRIDGE_GRADES.B.minIntact) return 'B';
    return 'C';
  }
  if (starReached && intact >= GRADES.S.minIntact && score >= GRADES.S.minScore) return 'S';
  if (starReached && intact >= GRADES.A.minIntact) return 'A';
  if (starReached || intact >= GRADES.B.minIntact) return 'B';
  return 'C';
}

/** The grade's medal colour and subtitle. */
export const GRADE_STYLE = {
  S: { color: '#ffe45c', sub: 'LEGENDARY BUILD', blurb: 'The star, the ball, the whole yard — conquered.' },
  A: { color: '#7ddc5f', sub: 'SOLID ENGINEERING', blurb: 'Tall, tough, and still standing when it mattered.' },
  B: { color: '#5fc3e8', sub: 'STOOD ITS GROUND', blurb: 'It bent. It wobbled. Parts of it lived.' },
  C: { color: '#ff8a7a', sub: 'BACK TO THE DRAWING BOARD', blurb: 'Physics is a harsh foreman. Build it again.' },
};

/** The grade's medal colour and subtitle for BRIDGE runs. */
export const BRIDGE_GRADE_STYLE = {
  S: { color: '#ffe45c', sub: 'LEGENDARY CROSSING', blurb: 'Over the chasm, onto the flag — flawless.' },
  A: { color: '#7ddc5f', sub: 'SOLID SPAN', blurb: 'The bridge held and the cart rolled home.' },
  B: { color: '#5fc3e8', sub: 'IT HELD... MOSTLY', blurb: 'Parts of it made it. Parts of it did not.' },
  C: { color: '#ff8a7a', sub: 'BACK TO THE DRAWING BOARD', blurb: 'Physics is a harsh foreman. Build it again.' },
};

/**
 * Assemble the result data for the end screen from the world and the run log.
 * `best` is the stored best score; `isNewBest` is set by the caller after it
 * updates storage.
 */
export function buildResult(world, runLog, score, best, isNewBest, prevBest) {
  const mode = world.mode;
  const grade = computeGrade({
    mode,
    starReached: world.starReached,
    flagReached: world.flagReached,
    intact: score.intact,
    score: score.total,
  });
  const style = mode === 'bridge' ? BRIDGE_GRADE_STYLE[grade] : GRADE_STYLE[grade];
  return {
    mode,
    grade,
    gradeTitle: style.sub,
    gradeBlurb: style.blurb,
    score: score.total,
    best,
    prevBest: prevBest ?? best,
    isNewBest,
    heightM: world.maxHeightM,
    partsPlaced: world.parts.length + world.bombsUsed,
    partsIntact: score.intact,
    ballHits: world.ballHits,
    bombsUsed: world.bombsUsed,
    collapsed: world.collapsedParts(),
    survived: world.survived(),
    starReached: world.starReached,
    testSeconds: world.testTime,
    launched: world.launched,
    // Bridge numbers (0/false in tower mode).
    flagReached: world.flagReached,
    cartCrossed: world.cartCrossed,
    cartDistanceM: world.cartDistanceM(),
    flagScore: score.flagScore ?? 0,
    distanceScore: score.distanceScore ?? 0,
    log: runLog.slice(-8),
  };
}
