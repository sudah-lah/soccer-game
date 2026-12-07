// Lantern League — the four screenshot scenes. Each one seeds a real
// match state (score, clock, positions) and freezes the clock, so the
// render is a genuine frame of the game at its best moments.
import { HOME, AWAY, PITCH } from './config.js';
import { resetPositions } from './match.js';
import { goalCentre } from './physics.js';

function place(match, team, role, x, y, face) {
  const p = match.players.find((q) => q.team === team && q.role === role);
  if (!p) return null;
  p.x = x; p.y = y;
  if (face !== undefined) p.face = face;
  return p;
}

function freeze(match, phase, clock, home, away) {
  match.phase = phase;
  match.clock = clock;
  match.score = { home, away };
  match.frozen = true;
  match.banner = '';
  match.bannerSub = '';
  match.phaseTimer = 0;
  match.excitement = 0.85;
}

// Kickoff: both teams in shape, the Foxes about to start, 0–0.
export function sceneKickoff(match) {
  resetPositions(match, HOME);
  freeze(match, 'countdown', 0, 0, 0);
  match.phaseTimer = 2.1;
  match.banner = 'KICK OFF';
  match.bannerSub = 'Ember Foxes vs Tide Sharks';
  match.excitement = 0.5;
}

// Attack: the Foxes' #9 drives into the box, 1–0 up, a Shark closing in.
export function sceneAttack(match) {
  resetPositions(match, HOME);
  freeze(match, 'play', 67, 1, 0);
  const cy = PITCH.y + PITCH.h / 2;
  const fw = place(match, HOME, 'FW', PITCH.x + PITCH.w - 250, cy - 40, -0.35);
  const mf = place(match, HOME, 'MF', PITCH.x + PITCH.w - 430, cy + 90, -0.2);
  const df1 = place(match, AWAY, 'DF', PITCH.x + PITCH.w - 190, cy + 30, Math.PI);
  const df2 = place(match, AWAY, 'DF', PITCH.x + PITCH.w - 120, cy - 90, Math.PI);
  const gk = place(match, AWAY, 'GK', PITCH.x + PITCH.w - 34, cy + 12, Math.PI);
  place(match, AWAY, 'FW', PITCH.x + PITCH.w - 520, cy - 120, Math.PI);
  place(match, HOME, 'DF', PITCH.x + PITCH.w - 560, cy + 130, 0);
  if (fw) {
    match.ball.owner = fw;
    fw.hasBall = true;
    match.ball.x = fw.x + 18;
    match.ball.y = fw.y - 6;
    match.ball.vx = 0; match.ball.vy = 0;
    match.controlled = fw;
  }
  if (gk) { gk.x = PITCH.x + PITCH.w - 30; }
  match.stats.shots = { home: 4, away: 2 };
  match.stats.passes = { home: 18, away: 12 };
  match.stats.possession = { home: 42, away: 25 };
}

// Goal: the ball is in the net, the crowd erupts, confetti falls, 2–1.
export function sceneGoal(match) {
  resetPositions(match, HOME);
  freeze(match, 'goal', 81, 2, 1);
  const cy = PITCH.y + PITCH.h / 2;
  const goal = goalCentre(1);
  match.ball.owner = null;
  match.ball.x = goal.x + 12;
  match.ball.y = cy + 10;
  match.ball.z = 0;
  match.ball.vx = 0; match.ball.vy = 0;
  match.ball.trail = [];
  const fw = place(match, HOME, 'FW', PITCH.x + PITCH.w - 210, cy - 60, 0.4);
  const mf = place(match, HOME, 'MF', PITCH.x + PITCH.w - 330, cy + 70, 0);
  const gk = place(match, AWAY, 'GK', PITCH.x + PITCH.w - 60, cy - 30, Math.PI);
  place(match, AWAY, 'DF', PITCH.x + PITCH.w - 150, cy + 60, Math.PI);
  place(match, HOME, 'DF', PITCH.x + PITCH.w - 480, cy - 110, 0);
  if (fw) match.controlled = fw;
  match.goalScorer = fw;
  match.banner = 'GOAL!';
  match.bannerSub = 'EMBER FOXES — #9 finds the net';
  match.excitement = 1;
  match.phaseTimer = 1.4;
  match.stats.shots = { home: 7, away: 3 };
  match.stats.passes = { home: 26, away: 19 };
  match.stats.possession = { home: 55, away: 26 };
  for (let i = 0; i < 120; i++) {
    match.confetti.push({
      x: goal.x - 140 + Math.random() * 260,
      y: cy - 120 + Math.random() * 160,
      vx: (Math.random() - 0.5) * 120,
      vy: 30 + Math.random() * 90,
      color: ['#ffd166', '#e5484d', '#7fe3ff', '#ffffff', '#8affc1'][i % 5],
      size: 3 + Math.random() * 4,
      life: 2.4,
    });
  }
}

// Full time: the Foxes take the Lantern Cup 3–1, stats on the panel.
export function sceneFullTime(match) {
  resetPositions(match, HOME);
  freeze(match, 'fulltime', 120, 3, 1);
  match.banner = 'FULL TIME';
  match.bannerSub = 'EMBER FOXES take the Lantern Cup';
  match.stats.shots = { home: 9, away: 4 };
  match.stats.passes = { home: 34, away: 22 };
  match.stats.possession = { home: 71, away: 49 };
  match.ball.x = PITCH.x + PITCH.w / 2;
  match.ball.y = PITCH.y + PITCH.h / 2;
  match.ball.owner = null;
}

export const SCENES = {
  kickoff: sceneKickoff,
  attack: sceneAttack,
  goal: sceneGoal,
  end: sceneFullTime,
};
