// The parts catalog made real: each part id becomes a matter.js body (or,
// for a rope, a chain of small bodies tied by constraints). Every part the
// player places is recorded here with its birth pose, so the run can tell
// which parts stayed put and which tumbled.

import { PARTS } from './config.js';

const { Bodies, Body, Composite, Constraint } = window.Matter;

let nextPartId = 1;

/**
 * Create a part body (or rope chain) at (x, y) rotated `angle` radians.
 * Returns { id, kind, bodies, anchor, birth, label } where `bodies` are the
 * matter bodies to add to the world and `anchor` is the rope's fixed point
 * (null for other parts). `birth` is the placement pose, used to score
 * "intact" parts after the test.
 */
export function createPart(kind, x, y, angle) {
  const def = PARTS[kind];
  const id = nextPartId++;
  if (kind === 'rope') return createRope(id, x, y);
  let body;
  if (def.shape === 'circle') {
    body = Bodies.circle(x, y, def.w / 2, {
      density: def.density, friction: def.friction, restitution: def.restitution,
      angle, label: `part:${kind}`,
    });
  } else {
    body = Bodies.rectangle(x, y, def.w, def.h, {
      density: def.density, friction: def.friction, restitution: def.restitution,
      angle, chamfer: { radius: 4 }, label: `part:${kind}`,
    });
  }
  return {
    id, kind, bodies: [body], anchor: null,
    birth: { x, y, angle },
    label: def.name,
  };
}

/**
 * A rope hangs from the clicked point: a fixed anchor plus 6 small links
 * tied by stiff constraints, ending in a heavier knot that can catch parts.
 */
function createRope(id, x, y) {
  const def = PARTS.rope;
  const linkR = 7;
  const linkGap = 24;
  const links = [];
  const constraints = [];
  // One shared collision group so the links never collide with each other.
  const group = Body.nextGroup(true);
  let prev = null;
  for (let i = 0; i < 6; i++) {
    const link = Bodies.circle(x, y + (i + 1) * linkGap, linkR, {
      density: i === 5 ? def.density * 4 : def.density,
      friction: def.friction, restitution: 0, label: 'part:rope',
      collisionFilter: { group },
    });
    links.push(link);
    if (prev === null) {
      constraints.push(Constraint.create({
        pointA: { x, y }, bodyB: link, pointB: { x: 0, y: -linkR },
        stiffness: 1, length: 0,
      }));
    } else {
      constraints.push(Constraint.create({
        bodyA: prev, pointA: { x: 0, y: linkR },
        bodyB: link, pointB: { x: 0, y: -linkR },
        stiffness: 0.9, length: 2,
      }));
    }
    prev = link;
  }
  // The knot at the end is a small block other parts can rest on.
  const knot = Bodies.rectangle(x, y + 7 * linkGap, 30, 14, {
    density: def.density * 3, friction: 0.6, label: 'part:rope',
    collisionFilter: { group },
  });
  links.push(knot);
  constraints.push(Constraint.create({
    bodyA: prev, pointA: { x: 0, y: linkR },
    bodyB: knot, pointB: { x: 0, y: -7 },
    stiffness: 0.9, length: 2,
  }));
  return {
    id, kind: 'rope', bodies: links, constraints, anchor: { x, y },
    birth: { x, y, angle: 0 },
    label: 'ROPE',
  };
}

/** Remove every body (and constraint) of a part from the world. */
export function removePart(world, part) {
  for (const body of part.bodies) Composite.remove(world, body);
  if (part.constraints) for (const c of part.constraints) Composite.remove(world, c);
}

/** Add every body (and constraint) of a part to the world. */
export function addPart(world, part) {
  for (const body of part.bodies) Composite.add(world, body);
  if (part.constraints) for (const c of part.constraints) Composite.add(world, c);
}

/** The main (first) body of a part — the one whose pose we score. */
export function mainBody(part) {
  return part.bodies[0];
}
