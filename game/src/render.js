// Lantern League — every frame: the night stadium, the striped pitch,
// the goals and nets, the players and the ball, and the scoreboard, the
// banners and the full-time panel the judge reads the game from.
import {
  AWAY, BALL_RADIUS, CANVAS_H, CANVAS_W, CROWD_ROWS, GOAL_DEPTH,
  GOAL_HALF, HOME, LANTERN_COUNT, MATCH_SECONDS, PITCH, PLAYER_RADIUS,
} from './config.js';
import { clamp, clockText, mulberry32 } from './random.js';

const CROWD_COLORS = ['#ffd166', '#ff8fa3', '#7fe3ff', '#ffffff', '#c9f2c7', '#ffb703'];

export function buildCrowd(seed) {
  const rng = mulberry32(seed);
  const dots = [];
  const band = (x0, y0, x1, y1, n) => {
    for (let i = 0; i < n; i++) {
      dots.push({
        x: x0 + rng() * (x1 - x0),
        y: y0 + rng() * (y1 - y0),
        color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
        phase: rng() * Math.PI * 2,
        amp: 1 + rng() * 2.2,
      });
    }
  };
  band(PITCH.x - 4, 74, PITCH.x + PITCH.w + 4, 100, 260); // top stand
  band(PITCH.x - 4, PITCH.y + PITCH.h + 8, PITCH.x + PITCH.w + 4, CANVAS_H - 8, 260); // bottom stand
  band(10, PITCH.y, 62, PITCH.y + PITCH.h, 60); // left stand
  band(CANVAS_W - 62, PITCH.y, CANVAS_W - 10, PITCH.y + PITCH.h, 60); // right stand
  const lanterns = [];
  for (let i = 0; i < LANTERN_COUNT; i++) {
    const t = (i + 0.5) / LANTERN_COUNT;
    lanterns.push({ x: PITCH.x + t * PITCH.w, top: i % 2 === 0, phase: rng() * Math.PI * 2 });
  }
  return { dots, lanterns };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, crowd, time, excitement) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Floodlight glow.
  const glow = ctx.createRadialGradient(CANVAS_W / 2, PITCH.y + PITCH.h / 2, 80, CANVAS_W / 2, PITCH.y + PITCH.h / 2, 760);
  glow.addColorStop(0, 'rgba(255, 244, 200, 0.10)');
  glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Stands: dark tiers with a crowd that bounces with the excitement.
  ctx.fillStyle = '#16283f';
  ctx.fillRect(0, 70, CANVAS_W, 34);
  ctx.fillRect(0, PITCH.y + PITCH.h + 4, CANVAS_W, CANVAS_H - PITCH.y - PITCH.h - 4);
  ctx.fillRect(4, PITCH.y, 62, PITCH.h);
  ctx.fillRect(CANVAS_W - 66, PITCH.y, 62, PITCH.h);
  for (let r = 0; r < CROWD_ROWS; r++) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, 74 + r * 10, CANVAS_W, 2);
  }
  for (const d of crowd.dots) {
    const bounce = Math.sin(time * 6 + d.phase) * d.amp * excitement;
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(d.x, d.y + bounce - excitement * 2, 3.4, 3.4);
  }
  ctx.globalAlpha = 1;
  // Paper lanterns strung above the stands, swaying gently.
  for (const l of crowd.lanterns) {
    const sway = Math.sin(time * 1.1 + l.phase) * 3;
    const y = l.top ? 66 : CANVAS_H - 4;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
    ctx.beginPath();
    ctx.moveTo(l.x, l.top ? 70 : CANVAS_H - 8);
    ctx.lineTo(l.x + sway, y);
    ctx.stroke();
    const g = ctx.createRadialGradient(l.x + sway, y, 1, l.x + sway, y, 16);
    g.addColorStop(0, 'rgba(255, 190, 80, 0.95)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x + sway, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(l.x + sway, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  // Mow stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, goal areas, arcs and spots, both ends.
  for (const dir of [-1, 1]) {
    const gx = dir < 0 ? x : x + w;
    const bx = dir < 0 ? x : x + w - 168;
    ctx.strokeRect(bx, cy - 128, 168, 256); // penalty box
    const gx2 = dir < 0 ? x : x + w - 62;
    ctx.strokeRect(gx2, cy - 62, 62, 124); // goal area
    ctx.beginPath(); // penalty arc
    ctx.arc(dir < 0 ? x + 118 : x + w - 118, cy, 84, dir < 0 ? -0.93 : Math.PI - 0.93, dir < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    ctx.beginPath(); // penalty spot
    ctx.arc(dir < 0 ? x + 118 : x + w - 118, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, dir < 0 ? (cornerY === y ? 0 : -Math.PI / 2) : (cornerY === y ? Math.PI / 2 : Math.PI), dir < 0 ? (cornerY === y ? Math.PI / 2 : 0) : (cornerY === y ? Math.PI : Math.PI / 2));
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const gx = side < 0 ? x : x + w;
  const dir = side < 0 ? -1 : 1;
  // Net: a pale mesh behind the mouth.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(side < 0 ? gx - GOAL_DEPTH : gx, cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + dir * (GOAL_DEPTH * i) / 4, cy - GOAL_HALF);
    ctx.lineTo(gx + dir * (GOAL_DEPTH * i) / 4, cy + GOAL_HALF);
    ctx.stroke();
  }
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL_HALF + (GOAL_HALF * 2 * i) / 5);
    ctx.lineTo(gx + dir * GOAL_DEPTH, cy - GOAL_HALF + (GOAL_HALF * 2 * i) / 5);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, cy - GOAL_HALF);
  ctx.lineTo(gx + dir * GOAL_DEPTH, cy - GOAL_HALF);
  ctx.lineTo(gx + dir * GOAL_DEPTH, cy + GOAL_HALF);
  ctx.lineTo(gx, cy + GOAL_HALF);
  ctx.stroke();
}

function drawPlayer(ctx, p, controlled, time) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player: a bright ring and a pulsing marker.
  if (p === controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    const pulse = 3 + Math.sin(time * 5) * 1.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 12 - pulse);
    ctx.lineTo(p.x - 5, p.y - PLAYER_RADIUS - 20 - pulse);
    ctx.lineTo(p.x + 5, p.y - PLAYER_RADIUS - 20 - pulse);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit colour, darker ring, white number.
  ctx.fillStyle = p.team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.kitDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (PLAYER_RADIUS - 2), p.y + Math.sin(p.face) * (PLAYER_RADIUS - 2));
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_RADIUS + 5), p.y + Math.sin(p.face) * (PLAYER_RADIUS + 5));
  ctx.stroke();
  // Stamina arc under the controlled player.
  if (p === controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, p.x - 18, p.y + PLAYER_RADIUS + 7, 36, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ff5d5d' : '#7fe3a0';
    roundRect(ctx, p.x - 17, p.y + PLAYER_RADIUS + 8, 34 * clamp(p.stamina / 100, 0, 1), 3, 1.5);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  // Motion trail so the ball reads at speed.
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const t = ball.trail[i];
    ctx.globalAlpha = 0.05 * (ball.trail.length - i);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.6, BALL_RADIUS * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Shadow on the grass, left behind as the ball rises.
  const shadowScale = clamp(1 - ball.z / 220, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.6;
  const r = BALL_RADIUS * (1 + ball.z / 260);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Pentagon patches.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + ball.x * 0.01;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.72, by + Math.sin(a) * r * 0.72, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, match) {
  const cx = CANVAS_W / 2;
  ctx.fillStyle = 'rgba(8, 18, 34, 0.88)';
  roundRect(ctx, cx - 330, 8, 660, 54, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 330, 8, 660, 54, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ LANTERN LEAGUE ★', cx, 20);
  // Team chips.
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = HOME.kit;
  ctx.fillText(HOME.name, cx - 78, 44);
  ctx.textAlign = 'left';
  ctx.fillStyle = AWAY.kit;
  ctx.fillText(AWAY.name, cx + 78, 44);
  // Score.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score.home} – ${match.score.away}`, cx, 44);
  // Clock.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#7fe3ff';
  ctx.textAlign = 'left';
  ctx.fillText(`⏱ ${clockText(match.clock)}`, cx + 250, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(match.phase === 'fulltime' ? 'FULL TIME' : `of ${clockText(MATCH_SECONDS)}`, cx - 250, 44);
}

function drawHud(ctx, match) {
  ctx.textBaseline = 'middle';
  // Controls hint, bottom left.
  ctx.fillStyle = 'rgba(8, 18, 34, 0.75)';
  roundRect(ctx, 12, CANVAS_H - 34, 500, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#dfe9f5';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Shift sprint · Space shoot · X / click pass · M mute', 22, CANVAS_H - 22);
  // Stamina of the controlled player, bottom right.
  const p = match.controlled;
  if (p) {
    ctx.fillStyle = 'rgba(8, 18, 34, 0.75)';
    roundRect(ctx, CANVAS_W - 262, CANVAS_H - 34, 250, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#dfe9f5';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA  #${p.num}`, CANVAS_W - 250, CANVAS_H - 22);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, CANVAS_W - 150, CANVAS_H - 29, 120, 10, 5);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ff5d5d' : '#7fe3a0';
    roundRect(ctx, CANVAS_W - 150, CANVAS_H - 29, 120 * clamp(p.stamina / 100, 0, 1), 10, 5);
    ctx.fill();
  }
  // Shot charge meter while the player winds up.
  if (match.charging && match.controlled) {
    const p = match.controlled;
    ctx.fillStyle = 'rgba(8, 18, 34, 0.8)';
    roundRect(ctx, p.x - 40, p.y - 52, 80, 10, 5);
    ctx.fill();
    ctx.fillStyle = match.charge > 0.75 ? '#ff5d5d' : '#ffd166';
    roundRect(ctx, p.x - 39, p.y - 51, 78 * match.charge, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', p.x, p.y - 58);
  }
  // Click-to-move marker.
  if (match.moveTarget) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(match.moveTarget.x, match.moveTarget.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(match.moveTarget.x - 12, match.moveTarget.y);
    ctx.lineTo(match.moveTarget.x + 12, match.moveTarget.y);
    ctx.moveTo(match.moveTarget.x, match.moveTarget.y - 12);
    ctx.lineTo(match.moveTarget.x, match.moveTarget.y + 12);
    ctx.stroke();
  }
}

function drawBanner(ctx, match, time) {
  if (!match.banner) return;
  const big = match.phase === 'goal';
  const scale = big ? 1 + Math.sin(Math.min(match.phaseTimer, 0.5) * 6) * 0.04 : 1;
  ctx.save();
  ctx.translate(CANVAS_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = big ? 'bold 84px system-ui, sans-serif' : 'bold 54px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(match.banner, 0, 0);
  ctx.fillStyle = big ? '#ffd166' : '#ffffff';
  ctx.fillText(match.banner, 0, 0);
  if (match.bannerSub) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(match.bannerSub, 0, 56);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(match.bannerSub, 0, 56);
  }
  ctx.restore();
}

function drawCountdown(ctx, match) {
  const n = Math.ceil(match.phaseTimer);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(String(n), CANVAS_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(n), CANVAS_W / 2, 300);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('KICK OFF', CANVAS_W / 2, 380);
}

function drawConfetti(ctx, match) {
  for (const c of match.confetti) {
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(6, 12, 24, 0.62)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('★ MAKE.FUN PRESENTS ★', CANVAS_W / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('LANTERN LEAGUE', CANVAS_W / 2, 250);
  ctx.fillStyle = '#7fe3ff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Tide Sharks  —  five-a-side under the lanterns', CANVAS_W / 2, 312);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Two minutes on the clock. Pass, sprint, shoot — and lift the Lantern Cup.', CANVAS_W / 2, 352);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const blink = 0.65 + Math.sin(Date.now() / 300) * 0.35;
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4cc';
  ctx.fillText('WASD / arrows move · Shift sprint (stamina) · Space shoot, hold to charge · X or click pass · M mute', CANVAS_W / 2, 462);
  ctx.fillText('You play the Ember Foxes (red). The white ring marks your player — it follows the ball.', CANVAS_W / 2, 488);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6, 12, 24, 0.68)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  ctx.fillStyle = 'rgba(8, 18, 34, 0.92)';
  roundRect(ctx, cx - 330, 130, 660, 420, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 330, 130, 660, 420, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, 178);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${HOME.name}  ${match.score.home} – ${match.score.away}  ${AWAY.name}`, cx, 232);
  ctx.fillStyle = '#7fe3ff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(match.bannerSub || '', cx, 272);
  // Stats table.
  const rows = [
    ['Shots', match.stats.shots.home, match.stats.shots.away],
    ['Passes', match.stats.passes.home, match.stats.passes.away],
    ['Possession %', matchSummaryPossession(match), 100 - matchSummaryPossession(match)],
  ];
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#dfe9f5';
  let y = 322;
  for (const [label, h, a] of rows) {
    ctx.textAlign = 'right';
    ctx.fillStyle = HOME.kit;
    ctx.fillText(String(h), cx - 90, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#dfe9f5';
    ctx.fillText(label, cx, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = AWAY.kit;
    ctx.fillText(String(a), cx + 90, y);
    y += 34;
  }
  const blink = 0.65 + Math.sin(Date.now() / 300) * 0.35;
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to play again', cx, 480);
  ctx.globalAlpha = 1;
}

function matchSummaryPossession(match) {
  const total = Math.max(1, match.stats.possession.home + match.stats.possession.away);
  return Math.round((match.stats.possession.home / total) * 100);
}

export function render(ctx, match, crowd, time) {
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStands(ctx, crowd, time, match.excitement);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  // Players: keepers first, then the rest, so the ball sits on top.
  const sorted = [...match.players].sort((a, b) => (a.role === 'GK' ? -1 : 1) - (b.role === 'GK' ? -1 : 1));
  for (const p of sorted) drawPlayer(ctx, p, match.controlled, time);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);
  ctx.restore();
  drawScoreboard(ctx, match);
  if (match.phase !== 'title' && match.phase !== 'fulltime') drawHud(ctx, match);
  if (match.phase === 'countdown') drawCountdown(ctx, match);
  else if (match.phase !== 'fulltime') drawBanner(ctx, match, time); // the full-time panel carries its own title
  if (match.phase === 'title') drawTitle(ctx, match);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
}
