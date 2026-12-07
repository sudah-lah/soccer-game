// Lantern League — the brains: formation shape, pressing, the keeper's
// line, and the decisions an AI ball carrier makes (dribble, pass, shoot).
import {
  DRIBBLE_SPEED, FORMATION, GOAL_HALF, PASS_SPEED, PITCH,
  SHOT_SPEED_MAX, SHOT_SPEED_MIN, SPRINT_SPEED, WALK_SPEED,
} from './config.js';
import { angleTo, clamp, dist, lerp } from './random.js';
import { goalCentre, movePlayerToward } from './physics.js';

// Where a role stands: its formation spot, shifted toward the ball and
// pushed up the pitch when its team has it.
export function formationSpot(team, role, ball, hasPossession) {
  const dir = team.attackDir;
  const ownGoalX = dir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  const oppGoalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const fx = lerp(ownGoalX, oppGoalX, role.x);
  const fy = PITCH.y + PITCH.h * role.y;
  const shift = hasPossession ? 0.16 : -0.05;
  const ballPull = 0.22;
  const x = clamp(
    fx + dir * shift * PITCH.w * 0.5 + (ball.x - fx) * ballPull * 0.4,
    PITCH.x + 14, PITCH.x + PITCH.w - 14,
  );
  const y = clamp(fy + (ball.y - fy) * ballPull * 0.5, PITCH.y + 16, PITCH.y + PITCH.h - 16);
  return { x, y };
}

export function formationRole(index) {
  return FORMATION[index % FORMATION.length];
}

// Pick the best pass target: a teammate ahead of the carrier, open, and
// in the direction the passer is facing (or toward a point, for clicks).
export function choosePassTarget(carrier, mates, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  const aimAngle = angleTo(carrier.x, carrier.y, aimX, aimY);
  for (const m of mates) {
    if (m === carrier) continue;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40 || d > 620) continue;
    const a = angleTo(carrier.x, carrier.y, m.x, m.y);
    let diff = Math.abs(a - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const forward = (m.x - carrier.x) * carrier.team.attackDir;
    const score = forward * 0.6 + (Math.PI - diff) * 160 - d * 0.35;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// Lead a moving target so the pass arrives at its feet.
export function leadPass(ball, target, power) {
  const d = dist(ball.x, ball.y, target.x, target.y);
  const t = d / Math.max(power, 200);
  const tx = target.x + target.vx * t * 0.8;
  const ty = target.y + target.vy * t * 0.8;
  const a = angleTo(ball.x, ball.y, tx, ty);
  ball.vx = Math.cos(a) * power;
  ball.vy = Math.sin(a) * power;
  ball.z = 0;
  ball.vz = 0;
}

// A shot at the opponent's goal: pick a corner, rise a little, and go.
// Rushed shots sometimes miss: a wild one flies past the post instead.
export function takeShot(ball, shooter, power01) {
  const goal = goalCentre(shooter.team.attackDir);
  const cy = PITCH.y + PITCH.h / 2;
  const wild = Math.random() < 0.08;
  const corner = shooter.y < cy ? cy + GOAL_HALF * 0.85 : cy - GOAL_HALF * 0.85;
  const ty = wild
    ? cy + (shooter.y < cy ? 1 : -1) * (GOAL_HALF + 16 + Math.random() * 12)
    : corner + (Math.random() - 0.5) * 24;
  const tx = goal.x + shooter.team.attackDir * 14;
  const a = angleTo(ball.x, ball.y, tx, ty);
  const speed = lerp(SHOT_SPEED_MIN, SHOT_SPEED_MAX, power01);
  ball.vx = Math.cos(a) * speed;
  ball.vy = Math.sin(a) * speed;
  ball.vz = 120 + power01 * 120; // the shot rises off the grass, under the bar
  ball.z = 2;
}

// The goalkeeper: hold the line, track the ball, and rush a close shot.
// When a shot is flying at the goal, he shuffles to where the ball will
// cross the line instead of where it is now. After a parry he is down on
// the grass for a beat, and the rebound is live.
export function keeperMove(keeper, ball, dt) {
  if (keeper.recover > 0) return; // down after a parry: the rebound is live
  const goal = goalCentre(-keeper.team.attackDir);
  const lineX = goal.x + keeper.team.attackDir * 18;
  const danger = dist(ball.x, ball.y, goal.x, goal.y) < 260;
  const incoming = ball.vx * keeper.team.attackDir < -150
    && Math.abs(ball.vx) > 400
    && Math.abs(ball.y - goal.y) < 170
    && dist(ball.x, ball.y, goal.x, goal.y) < 340;
  let tx;
  let ty;
  let speed;
  if (incoming) {
    // Read the shot late and guess: the predicted crossing point carries
    // an error, and the dive is quick but not instant, so a shot placed
    // in the corner from close in beats him while one at his body does not.
    const t = Math.abs((goal.x - ball.x) / Math.max(1, Math.abs(ball.vx)));
    const py = clamp(ball.y + ball.vy * t, goal.y - GOAL_HALF, goal.y + GOAL_HALF)
      + (Math.random() - 0.5) * 100;
    tx = lineX;
    ty = clamp(py, goal.y - GOAL_HALF - 10, goal.y + GOAL_HALF + 10);
    speed = 185; // a dive, but a human-paced one
  } else if ((danger && ball.vx * keeper.team.attackDir < -120 && Math.abs(ball.y - goal.y) < 130
      && Math.hypot(ball.vx, ball.vy) < 400) // only rush a slow ball, never a shot
    || (dist(ball.x, ball.y, keeper.x, keeper.y) < 90 && Math.hypot(ball.vx, ball.vy) < 400)) {
    tx = ball.x; ty = ball.y; speed = SPRINT_SPEED * 0.92; // dive out
  } else {
    tx = lineX;
    ty = clamp(ball.y, goal.y - GOAL_HALF - 6, goal.y + GOAL_HALF + 6);
    speed = WALK_SPEED * 0.9;
  }
  movePlayerToward(keeper, tx, ty, speed, dt);
}

// One AI outfield decision per tick for the ball carrier.
export function carrierDecision(carrier, mates, foes, ball, dt, decide) {
  const goal = goalCentre(carrier.team.attackDir);
  const goalDist = dist(carrier.x, carrier.y, goal.x, goal.y);
  const nearestFoe = foes.reduce((best, f) => {
    const d = dist(carrier.x, carrier.y, f.x, f.y);
    return d < best.d ? { f, d } : best;
  }, { f: null, d: Infinity });
  const pressured = nearestFoe.d < 70;

  decide.cool -= dt;
  if (decide.cool > 0) return { action: 'dribble' };
  if (goalDist < 250 && Math.abs(carrier.y - goal.y) < 190) {
    decide.cool = 1.1;
    return { action: 'shoot', power: clamp(1 - goalDist / 420, 0.45, 1) };
  }
  if (pressured) {
    const target = choosePassTarget(carrier, mates, goal.x, goal.y);
    if (target) { decide.cool = 1.0; return { action: 'pass', target }; }
  }
  if (Math.random() < dt * 0.25) {
    const target = choosePassTarget(carrier, mates, goal.x, goal.y);
    if (target && Math.random() < 0.6) { decide.cool = 1.2; return { action: 'pass', target }; }
  }
  return { action: 'dribble' };
}

// Where a dribbling carrier heads: up the pitch, away from the nearest foe.
export function dribbleTarget(carrier, foes) {
  const goal = goalCentre(carrier.team.attackDir);
  let tx = lerp(carrier.x, goal.x, 0.35);
  let ty = lerp(carrier.y, goal.y, 0.3);
  const nearest = foes.reduce((best, f) => {
    const d = dist(carrier.x, carrier.y, f.x, f.y);
    return d < best.d ? { f, d } : best;
  }, { f: null, d: Infinity });
  if (nearest.f && nearest.d < 80) {
    const away = angleTo(nearest.f.x, nearest.f.y, carrier.x, carrier.y);
    tx += Math.cos(away) * 90;
    ty += Math.sin(away) * 90;
  }
  return {
    x: clamp(tx, PITCH.x + 10, PITCH.x + PITCH.w - 10),
    y: clamp(ty, PITCH.y + 10, PITCH.y + PITCH.h - 10),
  };
}

// An off-ball AI player: press the carrier, mark, or hold shape.
export function offBallMove(p, ball, carrier, hasPossession, mates, dt) {
  const spot = formationSpot(p.team, FORMATION[p.roleIndex], ball, hasPossession);
  let tx = spot.x;
  let ty = spot.y;
  let speed = WALK_SPEED * 0.92;
  if (carrier && !hasPossession) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    const rank = mates.filter((m) => m !== p && dist(m.x, m.y, carrier.x, carrier.y) < d).length;
    if (rank < 2) { tx = carrier.x; ty = carrier.y; speed = SPRINT_SPEED * 0.9; }
  }
  if (!carrier) {
    // A loose ball is live: the nearest player on each team chases it.
    const d = dist(p.x, p.y, ball.x, ball.y);
    const nearOwnGoal = p.role === 'GK' && dist(ball.x, ball.y, goalCentre(-p.team.attackDir).x, goalCentre(-p.team.attackDir).y) < 170;
    const rank = mates.filter((m) => m !== p && m.role !== 'GK' && dist(m.x, m.y, ball.x, ball.y) < d).length;
    if ((rank === 0 && p.role !== 'GK') || nearOwnGoal) {
      tx = ball.x; ty = ball.y; speed = SPRINT_SPEED;
    }
  }
  if (carrier && hasPossession && p.role !== 'GK') {
    // Make a forward run when the team has the ball.
    const run = 0.1 + 0.12 * Math.sin(p.wobble + ball.x * 0.004);
    tx += p.team.attackDir * PITCH.w * run * 0.4;
  }
  movePlayerToward(p, tx, ty, speed, dt);
}
