// TUMBLEWORKS — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Layout of the dense-but-tidy HUD (all in logical pixels). */
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 48 },
  goals: { x: 8, y: 56, w: 160, h: 600 },
  side: { x: 1112, y: 56, w: 160, h: 600 },
  play: { x: 176, y: 56, w: 928, h: 544 },
  toolbar: { x: 176, y: 608, w: 928, h: 48 },
  bottomBar: { x: 0, y: 664, w: 1280, h: 56 },
  // Left column, stacked inside the goals panel: the checklist (250),
  // the how-to (220) and the scene presets (110).
  howto: { x: 8, y: 318, w: 160, h: 220 },
  scene: { x: 8, y: 546, w: 160, h: 110 },
};

/** The build zone inside the playfield: ground, walls, star. */
export const YARD = {
  groundY: 580, // top of the ground slab inside the playfield
  groundH: 20,
  star: { x: 640, y: 118, r: 26 },
  // The crane's trolley hangs at top-centre so the ball swings through the
  // tower; the ball parks up-right at one chain-length from the pivot.
  cranePivot: { x: 640, y: 70 },
  ballPark: { x: 886, y: 242 },
  ballR: 34,
  chainLen: 300,
};

/** BRIDGE mode: the chasm in the ground, the flag and the cart's start. */
export const BRIDGE = {
  gapLeft: 620, // left edge of the chasm (logical x)
  gapRight: 860, // right edge of the chasm (logical x) — 12 m wide
  flag: { x: 960, y: 580 }, // the flag's base, on the far bank
  cartStart: { x: 320, y: 536 }, // the cart bed's centre at launch (wheels touch the ground)
};

/** The two modes: TOWER (reach the star, survive the ball) and BRIDGE (span the gap, drive the cart to the flag). */
export const MODES = {
  tower: { id: 'tower', name: 'TOWER', icon: '🗼' },
  bridge: { id: 'bridge', name: 'BRIDGE', icon: '🌉' },
};

/** Parts budget: the player may place at most this many parts. */
export const BUDGET = 20;

/** How long a test runs (seconds) before the result screen, at most. */
export const TEST = {
  maxSeconds: 9,
  minSeconds: 3.5,
  settleSpeed: 0.35, // mean part speed below this counts as settled
  settleSeconds: 1.0,
  quakeSeconds: 1.6,
};

/** The parts catalog: 6 parts, each with a job, a cost and a look. */
export const PARTS = {
  beam: {
    id: 'beam', name: 'BEAM', sub: 'wood', key: '1',
    w: 112, h: 16, shape: 'rect', density: 0.0011, friction: 0.65, restitution: 0.05,
    color: '#c98a3d', dark: '#8a5a1d', edge: '#6e4514',
  },
  block: {
    id: 'block', name: 'BLOCK', sub: 'steel', key: '2',
    w: 56, h: 56, shape: 'rect', density: 0.0042, friction: 0.5, restitution: 0.02,
    color: '#9aa7b5', dark: '#5f6d7d', edge: '#46525f',
  },
  wheel: {
    id: 'wheel', name: 'WHEEL', sub: 'rolls', key: '3',
    w: 52, h: 52, shape: 'circle', density: 0.0016, friction: 0.08, restitution: 0.35,
    color: '#3d3d46', dark: '#232329', edge: '#15151a',
  },
  balloon: {
    id: 'balloon', name: 'BALLOON', sub: 'lifts', key: '4',
    w: 46, h: 46, shape: 'circle', density: 0.0004, friction: 0.1, restitution: 0.4,
    color: '#e5534b', dark: '#a82e28', edge: '#7d1f1a',
  },
  rope: {
    id: 'rope', name: 'ROPE', sub: 'hangs', key: '5',
    w: 24, h: 150, shape: 'rope', density: 0.0006, friction: 0.4, restitution: 0.0,
    color: '#d9b06a', dark: '#a67c33', edge: '#7d5c22',
  },
  bomb: {
    id: 'bomb', name: 'BOMB', sub: 'booms', key: '6',
    w: 42, h: 42, shape: 'circle', density: 0.0022, friction: 0.5, restitution: 0.1,
    color: '#2b2b33', dark: '#17171c', edge: '#000000',
  },
};
export const PART_ORDER = ['beam', 'block', 'wheel', 'balloon', 'rope', 'bomb'];

/** Goals checklist (left panel) for TOWER mode. Each goal is checked live from the run. */
export const GOALS_TOWER = [
  { id: 'star', label: 'Reach the STAR', hint: 'top of the yard' },
  { id: 'survive', label: 'Survive the ball', hint: 'tower still standing' },
  { id: 'intact10', label: 'Keep 10+ parts intact', hint: 'after the test' },
  { id: 'height', label: 'Tower 8 m or taller', hint: 'height counts' },
  { id: 'wheels', label: 'Roll it: use a wheel', hint: 'then press LAUNCH' },
  { id: 'bomb', label: 'Set off a bomb', hint: 'chaos is a tool' },
];

/** Goals checklist for BRIDGE mode. */
export const GOALS_BRIDGE = [
  { id: 'flag', label: 'Reach the FLAG', hint: 'cart to the far bank' },
  { id: 'cross', label: 'Cross the gap', hint: 'cart over the chasm' },
  { id: 'intact8', label: 'Keep 8+ parts intact', hint: 'after the launch' },
  { id: 'span', label: 'Span 10 m or more', hint: 'bridge length counts' },
  { id: 'wheels', label: 'Roll it: use a wheel', hint: 'then press LAUNCH' },
  { id: 'bomb', label: 'Set off a bomb', hint: 'chaos is a tool' },
];

/** Scene presets: one-click demo builds for the SCENE panel. */
export const SCENES = [
  { id: 'tower', label: 'TOWER', mode: 'tower' },
  { id: 'bridge', label: 'BRIDGE', mode: 'bridge' },
  { id: 'car', label: 'CAR', mode: null },
  { id: 'empty', label: 'EMPTY', mode: null },
];

/**
 * Grade thresholds, deterministic and stated here (results.js applies them):
 *   TOWER — S: star reached, 12+ parts intact, score 1500+  "LEGENDARY BUILD"
 *            A: star reached, 8+ parts intact              "SOLID ENGINEERING"
 *            B: star reached, or 10+ parts intact          "STOOD ITS GROUND"
 *            C: anything else                               "BACK TO THE DRAWING BOARD"
 *   BRIDGE — S: flag reached, 10+ parts intact, score 1200+ "LEGENDARY CROSSING"
 *            A: flag reached, 6+ parts intact               "SOLID SPAN"
 *            B: flag reached, or 8+ parts intact           "IT HELD... MOSTLY"
 *            C: anything else                               "BACK TO THE DRAWING BOARD"
 */
export const GRADES = {
  S: { minScore: 1500, minIntact: 12, needsStar: true, title: 'LEGENDARY BUILD' },
  A: { minIntact: 8, needsStar: true, title: 'SOLID ENGINEERING' },
  B: { minIntact: 10, needsStar: false, title: 'STOOD ITS GROUND' },
  C: { title: 'BACK TO THE DRAWING BOARD' },
};

export const BRIDGE_GRADES = {
  S: { minScore: 1200, minIntact: 10, needsFlag: true, title: 'LEGENDARY CROSSING' },
  A: { minIntact: 6, needsFlag: true, title: 'SOLID SPAN' },
  B: { minIntact: 8, needsFlag: false, title: 'IT HELD... MOSTLY' },
  C: { title: 'BACK TO THE DRAWING BOARD' },
};

/** Score: height in metres (20 px = 1 m) is worth 40 a metre, each intact part 25, star 500. */
export const SCORE = { perMetre: 40, perIntactPart: 25, starBonus: 500, surviveBonus: 150 };

/** Bridge score: distance in metres is worth 25 a metre, each intact part 25, flag 500. */
export const BRIDGE_SCORE = { perMetre: 25, perIntactPart: 25, flagBonus: 500 };

/** Slow-mo factor: the world runs this much slower while slow-mo is on. */
export const SLOWMO = 0.35;

/** Wind: the W key cycles 0 → +2 → −2 → 0 m/s; the force is per unit wind. */
export const WIND = { cycle: [0, 2, -2], force: 0.00025 };

export const PALETTE = {
  skyTop: '#f7b733', skyMid: '#f98a3d', skyLow: '#e85d3d',
  sun: '#ffe9a8',
  ground: '#5d4632', groundTop: '#7d5f43', dirt: '#4a3626',
  panel: 'rgba(20, 24, 34, 0.88)', panelEdge: '#3a4356',
  panelLight: 'rgba(255, 255, 255, 0.06)',
  text: '#f4f1e8', muted: '#b9b3a4', accent: '#ffc93d', accent2: '#ff7a3d',
  green: '#7ddc5f', red: '#ff5a4e', blue: '#5fc3e8',
  crane: '#ffc93d', craneDark: '#d99a12', hazard: '#f2c230',
  star: '#ffe45c', starGlow: 'rgba(255, 228, 92, 0.35)',
  toolbar: 'rgba(20, 24, 34, 0.92)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';

/** Ticker tips shown in the bottom dialogue bar, in rotation. */
export const TIPS = [
  'TIP: Beams are light — stack steel blocks low, wood high.',
  'TIP: A balloon tied under a beam lifts it. Try it.',
  'TIP: Wheels roll — build a cart, then press LAUNCH.',
  'TIP: Ropes hang from where you click. Swing a beam into place.',
  'TIP: Bombs go off on a hard hit. Aim the chaos.',
  'TIP: The STAR sits at 23 m. Build tall, then survive the ball.',
  'TIP: BRIDGE mode — span the gap, then LAUNCH the cart to the flag.',
  'TIP: S slows time. W changes the wind. Both are real physics.',
  'TIP: Scene presets build a demo in one click. Test it, then make it yours.',
  'FOREMAN: That tower had better hold, kid. The ball is heavy.',
  'FOREMAN: I have seen prettier collapses. Build it again.',
];
