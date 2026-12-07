// Lantern League — the match itself: phases, possession, steals, goals,
// restarts, the clock, and the stats the full-time screen reports.
import {
  AWAY, BALL_STOP, DRIBBLE_SPEED, FORMATION, GOAL_DEPTH, GOAL_HALF,
  HOME, LOW_STAMINA_SPEED, MATCH_SECONDS, PASS_SPEED, PITCH,
  RESTART_PAUSE, SPRINT_DRAIN, SPRINT_SPEED, STAMINA_REGEN, STEAL_RADIUS,
  STEAL_TIME, TACKLE_COOLDOWN, TEAM_SIZE, WALK_SPEED,
} from './config.js';
import { clamp, clockText, dist } from './random.js';
import {
  ballPitchState, clampToPitch, goalCentre, makeBall, makePlayer,
  separatePlayers, stepBall,
} from './physics.js';
import {
  carrierDecision, choosePassTarget, dribbleTarget, formationSpot,
  keeperMove, leadPass, offBallMove, takeShot,
} from './ai.js';

export const PHASES = ['title', 'countdown', 'play', 'goal', 'restart', 'fulltime'];

export function createMatch(seed = 1) {
  const match = {
    seed,
    phase: 'title',
    phaseTimer: 0,
    clock: 0,
    score: { home: 0, away: 0 },
    players: [],
    ball: makeBall(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2),
    controlled: null,
    charge: 0,
    charging: false,
    moveTarget: null,
    banner: '',
    bannerSub: '',
    goalScorer: null,
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    },
    excitement: 0.25,
    confetti: [],
    shake: 0,
    aiDecide: { cool: 0 },
    gkHold: 0,
    lastShooter: null,
    kickoffTeam: HOME,
    frozen: false, // screenshot scenes freeze the clock
  };
  resetPositions(match, HOME);
  return match;
}

function buildSquads(match) {
  match.players = [];
  for (const team of [HOME, AWAY]) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      const role = FORMATION[i];
      const spot = formationSpot(team, role, match.ball, false);
      const p = makePlayer(team, role.role, role.num, i, spot.x, spot.y);
      p.face = team.attackDir > 0 ? 0 : Math.PI;
      match.players.push(p);
    }
  }
}

export function resetPositions(match, kickoffTeam) {
  match.kickoffTeam = kickoffTeam;
  buildSquads(match);
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  match.ball = makeBall(cx, cy);
  const fw = match.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const mf = match.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  if (fw) { fw.x = cx - kickoffTeam.attackDir * 26; fw.y = cy - 8; }
  if (mf) { mf.x = cx - kickoffTeam.attackDir * 26; mf.y = cy + 8; }
  match.ball.owner = fw || null;
  match.ball.lastTouch = kickoffTeam;
  match.controlled = match.players.find((p) => p.team === HOME && p.role === 'FW');
  match.charge = 0;
  match.charging = false;
  match.moveTarget = null;
}

export function startMatch(match, sounds) {
  match.score = { home: 0, away: 0 };
  match.clock = 0;
  match.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
  };
  match.confetti = [];
  match.excitement = 0.3;
  resetPositions(match, HOME);
  match.phase = 'countdown';
  match.phaseTimer = 2.1;
  match.banner = 'KICK OFF';
  match.bannerSub = 'Ember Foxes vs Tide Sharks';
  sounds.whistle(1);
}

function nearestHomeOutfield(match) {
  const ball = match.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== HOME || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best || match.players.find((p) => p.team === HOME);
}

// Switch the human's player to the Fox nearest the ball, but only when
// the new pick is clearly closer, so control never flickers.
export function autoSwitchControl(match) {
  const next = nearestHomeOutfield(match);
  if (!next) return;
  const cur = match.controlled;
  if (!cur || cur.role === 'GK') { match.controlled = next; return; }
  const ball = match.ball;
  if (dist(next.x, next.y, ball.x, ball.y) < dist(cur.x, cur.y, ball.x, ball.y) - 40) {
    match.controlled = next;
  }
}

function teamOf(player) {
  return player ? player.team : null;
}

function kickBall(match, player, targetX, targetY, power, sounds, isShot) {
  const ball = match.ball;
  ball.owner = null;
  player.hasBall = false;
  player.kickCooldown = 0.25;
  if (isShot) {
    takeShot(ball, player, power);
    match.stats.shots[player.team.key] += 1;
    match.lastShooter = player;
    sounds.kick(1);
  } else {
    leadPass(ball, { x: targetX, y: targetY, vx: 0, vy: 0 }, power);
    sounds.pass();
  }
  ball.lastTouch = player.team;
}

function passToMate(match, passer, target, sounds) {
  const ball = match.ball;
  ball.owner = null;
  passer.hasBall = false;
  passer.kickCooldown = 0.25;
  leadPass(ball, target, PASS_SPEED);
  match.stats.passes[passer.team.key] += 1;
  ball.lastTouch = passer.team;
  sounds.pass();
}

function awardGoal(match, scoringTeam, scorer, sounds) {
  match.score[scoringTeam.key] += 1;
  match.goalScorer = scorer;
  match.phase = 'goal';
  match.phaseTimer = 3.0;
  match.banner = 'GOAL!';
  match.bannerSub = `${scoringTeam.name} — #${scorer ? scorer.num : ''} finds the net`;
  match.excitement = 1;
  match.shake = 9;
  sounds.cheer();
  sounds.whistle(1);
  spawnConfetti(match);
}

function spawnConfetti(match) {
  const goal = goalCentre(match.goalScorer && match.goalScorer.team === HOME ? 1 : -1);
  for (let i = 0; i < 160; i++) {
    match.confetti.push({
      x: goal.x + (Math.random() - 0.5) * 120,
      y: goal.y + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 260,
      vy: -Math.random() * 260 - 40,
      color: ['#ffd166', '#e5484d', '#7fe3ff', '#ffffff', '#8affc1'][i % 5],
      size: 3 + Math.random() * 4,
      life: 1.6 + Math.random() * 0.8,
    });
  }
}

function restartAt(match, x, y, team, label, sub, forcedTaker = null) {
  const taker = forcedTaker || match.players
    .filter((p) => p.team === team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
  if (taker) { taker.x = clamp(x, PITCH.x + 16, PITCH.x + PITCH.w - 16); taker.y = clamp(y, PITCH.y + 16, PITCH.y + PITCH.h - 16); }
  match.ball.x = taker ? taker.x : x;
  match.ball.y = taker ? taker.y : y;
  match.ball.vx = 0; match.ball.vy = 0; match.ball.z = 0; match.ball.vz = 0;
  match.ball.owner = taker || null;
  match.ball.lastTouch = team;
  if (taker) taker.hasBall = true;
  match.phase = 'restart';
  match.phaseTimer = RESTART_PAUSE;
  match.banner = label;
  match.bannerSub = sub;
  autoSwitchControl(match);
}

function handleOutOfBounds(match, state) {
  const ball = match.ball;
  const last = ball.lastTouch || HOME;
  const other = last === HOME ? AWAY : HOME;
  const cy = PITCH.y + PITCH.h / 2;
  if (state === 'out-top' || state === 'out-bottom') {
    restartAt(match, clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30),
      state === 'out-top' ? PITCH.y + 24 : PITCH.y + PITCH.h - 24,
      other, 'THROW-IN', `${other.name} to restart`);
  } else if (state === 'out-left' || state === 'out-right') {
    const defendingLeft = state === 'out-left';
    const defending = defendingLeft ? HOME : AWAY;
    const attacking = defending === HOME ? AWAY : HOME;
    if (last === attacking) {
      // Attacker touched it last: goal kick, taken by the goalkeeper.
      const gk = match.players.find((p) => p.team === defending && p.role === 'GK');
      const gx = defendingLeft ? PITCH.x + 130 : PITCH.x + PITCH.w - 130;
      restartAt(match, gx, cy, defending, 'GOAL KICK', `${defending.name} restart the play`, gk);
    } else {
      // Defender touched it last: corner for the attackers.
      const cornerY = ball.y < cy ? PITCH.y + 18 : PITCH.y + PITCH.h - 18;
      const cornerX = defendingLeft ? PITCH.x + 18 : PITCH.x + PITCH.w - 18;
      restartAt(match, cornerX, cornerY, attacking, 'CORNER', `${attacking.name} swing it in`);
    }
  }
}

function updateCrowd(match, dt) {
  const ball = match.ball;
  const nearGoal = Math.min(
    dist(ball.x, ball.y, PITCH.x, PITCH.y + PITCH.h / 2),
    dist(ball.x, ball.y, PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2),
  );
  const target = nearGoal < 320 ? 0.75 : 0.3;
  match.excitement += (target - match.excitement) * dt * 0.8;
}

function updateConfetti(match, dt) {
  for (const c of match.confetti) {
    c.life -= dt;
    c.vy += 300 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 0.99;
  }
  match.confetti = match.confetti.filter((c) => c.life > 0 && c.y < 740);
}

// The human's player: keys to run, Shift to sprint, Space to shoot,
// X or click to pass, click on empty grass to run there.
function updateControlled(match, input, sounds, dt) {
  const p = match.controlled;
  if (!p) return;
  const ball = match.ball;
  const mv = input.moveVector();
  const wantSprint = input.down('shift');
  p.sprinting = wantSprint && (mv.x !== 0 || mv.y !== 0) && p.stamina > 1;

  let speed = p.hasBall ? DRIBBLE_SPEED : WALK_SPEED;
  if (p.sprinting) speed = p.hasBall ? DRIBBLE_SPEED * 1.18 : SPRINT_SPEED;
  if (p.stamina < 15) speed *= LOW_STAMINA_SPEED;

  p.vx = 0; p.vy = 0;
  if (mv.x !== 0 || mv.y !== 0) {
    p.vx = mv.x * speed;
    p.vy = mv.y * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.face = Math.atan2(mv.y, mv.x);
    match.moveTarget = null;
  } else if (match.moveTarget) {
    const d = dist(p.x, p.y, match.moveTarget.x, match.moveTarget.y);
    if (d < 8) match.moveTarget = null;
    else {
      const a = Math.atan2(match.moveTarget.y - p.y, match.moveTarget.x - p.x);
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.face = a;
    }
  }
  clampToPitch(p, 4);

  if (!p.hasBall) { match.charging = false; match.charge = 0; }

  if (p.sprinting) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);

  // Passing: X, or a click while carrying the ball.
  if (p.hasBall) {
    if (input.pressed('x')) {
      const mates = match.players.filter((q) => q.team === HOME && q !== p);
      const target = choosePassTarget(p, mates, p.x + Math.cos(p.face) * 300, p.y + Math.sin(p.face) * 300);
      if (target) { passToMate(match, p, target, sounds); autoSwitchControl(match); }
    } else if (input.consumeClick()) {
      const mates = match.players.filter((q) => q.team === HOME && q !== p);
      const target = choosePassTarget(p, mates, input.mouse.x, input.mouse.y);
      if (target) { passToMate(match, p, target, sounds); autoSwitchControl(match); }
    }
    // Shooting: hold Space to charge, release to shoot at the far goal.
    if (input.down(' ')) {
      match.charging = true;
      match.charge = Math.min(1, match.charge + dt / 0.9);
    } else if (match.charging) {
      const power = 0.35 + match.charge * 0.65;
      kickBall(match, p, 0, 0, power, sounds, true);
      match.charging = false;
      match.charge = 0;
      autoSwitchControl(match);
    }
  } else if (input.consumeClick()) {
    match.moveTarget = { x: clamp(input.mouse.x, PITCH.x, PITCH.x + PITCH.w), y: clamp(input.mouse.y, PITCH.y, PITCH.y + PITCH.h) };
  }
}

function updateAI(match, sounds, dt) {
  const ball = match.ball;
  const carrier = ball.owner;
  const homeHas = carrier && carrier.team === HOME;
  for (const p of match.players) {
    if (p === match.controlled) continue;
    if (p.role === 'GK' && !(ball.owner === p)) { keeperMove(p, ball, dt); continue; }
    if (carrier && p === carrier) {
      // A goalkeeper who caught the ball holds it a beat, then plays out.
      if (p.role === 'GK') {
        match.gkHold += dt;
        if (match.gkHold > 1.1) {
          match.gkHold = 0;
          const mates = match.players.filter((q) => q.team === p.team && q.role !== 'GK');
          const target = mates.sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
          if (target) passToMate(match, p, target, sounds);
        }
        continue;
      }
      if (p.team === AWAY) {
        const mates = match.players.filter((q) => q.team === AWAY && q !== p);
        const foes = match.players.filter((q) => q.team === HOME);
        const decision = carrierDecision(p, mates, foes, ball, dt, match.aiDecide);
        if (decision.action === 'shoot') {
          kickBall(match, p, 0, 0, decision.power, sounds, true);
        } else if (decision.action === 'pass' && decision.target) {
          passToMate(match, p, decision.target, sounds);
        } else {
          const t = dribbleTarget(p, foes);
          const speed = DRIBBLE_SPEED * 0.95;
          const dx = t.x - p.x;
          const dy = t.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 1) {
            const s = Math.min(speed, d / dt);
            p.vx = (dx / d) * s;
            p.vy = (dy / d) * s;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.face = Math.atan2(dy, dx);
          } else { p.vx = 0; p.vy = 0; }
          clampToPitch(p, 4);
        }
        continue;
      }
      // A home teammate somehow has the ball while the human controls
      // someone else: hold position and wait for the switch.
      continue;
    }
    const mates = match.players.filter((q) => q.team === p.team && q !== p);
    offBallMove(p, ball, carrier, p.team === (carrier && carrier.team), mates, dt);
    clampToPitch(p, 4);
  }
}

// Steals: a defender pressed against the carrier wins the ball.
function updateSteals(match, dt) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier) return;
  for (const p of match.players) {
    if (p.team === carrier.team || p.role === 'GK') continue;
    if (p.tackleCooldown > 0) continue;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < STEAL_RADIUS) {
      const rate = (p === match.controlled ? 1.5 : 1) * (p.sprinting ? 1.5 : 1);
      p.tackleTimer += dt * rate;
      if (p.tackleTimer >= STEAL_TIME) {
        p.tackleTimer = 0;
        p.tackleCooldown = TACKLE_COOLDOWN;
        carrier.hasBall = false;
        ball.owner = p;
        p.hasBall = true;
        ball.x = p.x + Math.cos(p.face) * 16;
        ball.y = p.y + Math.sin(p.face) * 16;
        ball.lastTouch = p.team;
        if (p.team === HOME) match.controlled = p;
        else autoSwitchControl(match);
      }
    } else {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt * 2);
    }
  }
}

// A loose ball is won by the first player close enough and low enough.
function updatePickups(match) {
  const ball = match.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.kickCooldown > 0) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    // A fast shot beats everyone: only a slow ball can be trapped, and
    // the keeper only smothers one he can actually reach in time.
    const maxSpeed = p.role === 'GK' ? 620 : 650;
    if (d < 23 && ball.z < 26 && speed < maxSpeed && d < bestD) { best = p; bestD = d; }
  }
  if (best) {
    ball.owner = best;
    best.hasBall = true;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.lastTouch = best.team;
    if (best.team === HOME && best.role !== 'GK') match.controlled = best;
  }
}

// A goalkeeper parries a shot that comes within reach: the ball bounces
// back out instead of crossing the line.
function updateKeeperSaves(match) {
  const ball = match.ball;
  if (ball.owner) return;
  for (const gk of match.players.filter((p) => p.role === 'GK')) {
    const defendingRight = gk.team === AWAY;
    const towardGoal = defendingRight ? ball.vx > 150 : ball.vx < -150;
    if (!towardGoal) continue;
    if (dist(gk.x, gk.y, ball.x, ball.y) < 18 && ball.z < 45) {
      ball.vx = -ball.vx * 0.5 + (Math.random() - 0.5) * 120;
      ball.vy = (Math.random() - 0.5) * 300 + (ball.y < PITCH.y + PITCH.h / 2 ? 120 : -120);
      ball.vz = 150;
      ball.z = Math.max(ball.z, 4);
      ball.trail = [];
      gk.kickCooldown = 0.4;
      gk.recover = 0.9; // down on the grass: the rebound is there to win
      return;
    }
  }
}

function updateBallOwner(match, dt) {
  const ball = match.ball;
  const owner = ball.owner;
  if (!owner) return;
  ball.x = owner.x + Math.cos(owner.face) * 18;
  ball.y = owner.y + Math.sin(owner.face) * 18;
  ball.vx = owner.vx || 0;
  ball.vy = owner.vy || 0;
}

export function updateMatch(match, input, sounds, dt) {
  dt = Math.min(dt, 0.05);
  for (const p of match.players) {
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    p.recover = Math.max(0, (p.recover || 0) - dt);
    p.wobble += dt;
  }
  match.shake = Math.max(0, match.shake - dt * 22);
  updateConfetti(match, dt);

  if (match.phase === 'title') {
    if (input.pressed('enter') || input.consumeClick()) startMatch(match, sounds);
    idleDrift(match, dt);
    return;
  }
  if (match.phase === 'countdown') {
    if (!match.frozen) match.phaseTimer -= dt;
    if (match.phaseTimer <= 0 && !match.frozen) {
      match.phase = 'play';
      match.banner = '';
      match.bannerSub = '';
    }
    return;
  }
  if (match.phase === 'goal') {
    if (!match.frozen) match.phaseTimer -= dt;
    updateCrowd(match, dt);
    if (match.phaseTimer <= 0 && !match.frozen) {
      const conceding = match.goalScorer && match.goalScorer.team === HOME ? AWAY : HOME;
      resetPositions(match, conceding);
      match.phase = 'play';
      match.banner = '';
      match.bannerSub = '';
    }
    return;
  }
  if (match.phase === 'restart') {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.phase = 'play';
      match.banner = '';
      match.bannerSub = '';
    }
    return;
  }
  if (match.phase === 'fulltime') {
    if (input.pressed('r', 'enter') || input.consumeClick()) startMatch(match, sounds);
    return;
  }

  // phase === 'play'. A frozen screenshot scene holds its pose: the
  // clock and the players do not move, only the crowd and confetti do.
  if (match.frozen) return;
  match.clock += dt;
  if (match.ball.lastTouch) match.stats.possession[match.ball.lastTouch.key] += dt;
  // While defending or chasing a loose ball, control follows the Fox
  // nearest the ball (with hysteresis, so it never flickers).
  if (!match.ball.owner || match.ball.owner.team === AWAY) autoSwitchControl(match);
  updateControlled(match, input, sounds, dt);
  updateAI(match, sounds, dt);
  updateSteals(match, dt);
  if (match.ball.owner) updateBallOwner(match, dt);
  else stepBall(match.ball, dt);
  updatePickups(match);
  updateKeeperSaves(match);
  separatePlayers(match.players);
  for (const p of match.players) clampToPitch(p, 2);
  updateCrowd(match, dt);

  const state = ballPitchState(match.ball);
  if (state === 'goal-left' || state === 'goal-right') {
    const scoring = state === 'goal-right' ? HOME : AWAY;
    awardGoal(match, scoring, match.lastShooter, sounds);
    return;
  }
  if (state !== 'in') handleOutOfBounds(match, state);

  if (!match.frozen && match.clock >= MATCH_SECONDS) {    match.phase = 'fulltime';
    match.phaseTimer = 0;
    match.banner = 'FULL TIME';
    const h = match.score.home;
    const a = match.score.away;
    match.bannerSub = h === a ? 'Honours even under the lanterns'
      : `${h > a ? HOME.name : AWAY.name} take the Lantern Cup`;
    sounds.whistle(3);
  }
}

// On the title screen the players idle in formation with a slow drift.
function idleDrift(match, dt) {
  for (const p of match.players) {
    p.x += Math.cos(p.wobble) * 4 * dt;
    p.y += Math.sin(p.wobble * 1.3) * 4 * dt;
  }
  match.excitement = 0.35 + Math.sin(Date.now() / 1400) * 0.06;
}

export function matchSummary(match) {
  const total = Math.max(1, match.stats.possession.home + match.stats.possession.away);
  return {
    phase: match.phase,
    clock: clockText(match.clock),
    score: { ...match.score },
    shots: { ...match.stats.shots },
    passes: { ...match.stats.passes },
    possessionHomePct: Math.round((match.stats.possession.home / total) * 100),
    controlledNum: match.controlled ? match.controlled.num : null,
    ballOwner: match.ball.owner ? `${match.ball.owner.team.key}#${match.ball.owner.num}` : 'loose',
  };
}
