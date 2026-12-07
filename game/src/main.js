// Lantern League — bootstrap and game loop. Builds the match, reads the
// ?shot= scene (or ?seed=) for screenshots, and runs the frame loop.
import { CANVAS_H, CANVAS_W } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { createMatch, matchSummary, startMatch, updateMatch } from './match.js';
import { buildCrowd, render } from './render.js';
import { SCENES } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');
const sounds = new SoundBank();
const input = new Input(canvas);
const match = createMatch(seed);
const crowd = buildCrowd(seed);

// A screenshot scene seeds a frozen match state before the first frame.
const scene = params.get('shot');
if (scene && SCENES[scene]) SCENES[scene](match);

window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm') sounds.setMuted(!sounds.muted);
  if (['enter', ' '].includes(e.key.toLowerCase())) sounds.ensure();
});
canvas.addEventListener('mousedown', () => sounds.ensure());

// Debug hook for the screenshot driver and playtests: a small read-only
// summary of the match, never a cheat (it cannot change the game).
window.__lantern = () => matchSummary(match);

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  updateMatch(match, input, sounds, dt);
  render(ctx, match, crowd, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
