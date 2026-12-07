// Lantern League — the ball and the bodies: movement, friction, shots
// that rise, and the collisions that make a tackle feel like a tackle.
import {
  BALL_FRICTION, BALL_GRAVITY, BALL_RADIUS, BALL_STOP, GOAL_DEPTH,
  GOAL_HALF, PITCH, PLAYER_RADIUS,
} from './config.js';
import { clamp } from './random.js';

export function makeBall(x, y) {
  return { x, y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastTouch: null, trail: [] };
}

export function makePlayer(team, role, num, roleIndex, x, y) {
  return {
    team, role, num, roleIndex, x, y,
    vx: 0, vy: 0, face: team.attackDir > 0 ? 0 : Math.PI,
    stamina: 100, sprinting: false,
    tackleTimer: 0, tackleCooldown: 0, recover: 0,
    targetX: x, targetY: y, hasBall: false,
    kickCooldown: 0, wobble: Math.random() * Math.PI * 2,
  };
}

// The ball slows, falls back to the pitch, and remembers its trail so a
// fast shot draws a readable streak behind it.
export function stepBall(ball, dt) {
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL_STOP) { ball.vx = 0; ball.vy = 0; }
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 7) ball.trail.pop();
}

// A player runs toward a point at a capped speed, turning to face travel.
export function movePlayerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { p.vx = 0; p.vy = 0; return; }
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.face = Math.atan2(dy, dx);
}

// Keep a player inside the pitch (goalkeepers may step into their goal).
export function clampToPitch(p, margin = 0) {
  p.x = clamp(p.x, PITCH.x - GOAL_DEPTH + margin, PITCH.x + PITCH.w + GOAL_DEPTH - margin);
  p.y = clamp(p.y, PITCH.y + margin, PITCH.y + PITCH.h - margin);
}

// Two bodies cannot share a spot: push them apart along the line between.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// Where the ball is relative to the pitch: 'goal-left', 'goal-right',
// 'out-left', 'out-right', 'out-top', 'out-bottom', or 'in'. A ball under
// the crossbar (z < 60) inside the mouth is a goal; over it, it is out.
export function ballPitchState(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  if (ball.x < PITCH.x - GOAL_DEPTH) {
    return Math.abs(ball.y - cy) < GOAL_HALF && ball.z < 60 ? 'goal-left' : 'out-left';
  }
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
    return Math.abs(ball.y - cy) < GOAL_HALF && ball.z < 60 ? 'goal-right' : 'out-right';
  }
  if (ball.y < PITCH.y) return 'out-top';
  if (ball.y > PITCH.y + PITCH.h) return 'out-bottom';
  return 'in';
}

// Goal mouth centre for a team defending `side` (-1 left, 1 right).
export function goalCentre(side) {
  const x = side < 0 ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

// The nearest goalpost a shot must beat, for the keeper's dive.
export function goalPostY(ballY) {
  const cy = PITCH.y + PITCH.h / 2;
  return ballY < cy ? cy - GOAL_HALF : cy + GOAL_HALF;
}
