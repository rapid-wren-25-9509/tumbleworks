// The results screen's numbers: the grade (deterministic thresholds from
// config.js), the run stats and the "what happened" log. Pure functions over
// the world's recorded run — no rendering here.

import { GRADES } from './config.js';

/**
 * Grade the run. Thresholds, stated in config.js GRADES:
 *   S — star reached, 12+ parts intact, score 1500+
 *   A — star reached, 8+ parts intact
 *   B — star reached, or 10+ parts intact
 *   C — anything else
 */
export function computeGrade({ starReached, intact, score }) {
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

/**
 * Assemble the result data for the end screen from the world and the run log.
 * `best` is the stored best score; `isNewBest` is set by the caller after it
 * updates storage.
 */
export function buildResult(world, runLog, score, best, isNewBest, prevBest) {
  const grade = computeGrade({
    starReached: world.starReached,
    intact: score.intact,
    score: score.total,
  });
  return {
    grade,
    gradeTitle: GRADE_STYLE[grade].sub,
    gradeBlurb: GRADE_STYLE[grade].blurb,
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
    log: runLog.slice(-8),
  };
}
