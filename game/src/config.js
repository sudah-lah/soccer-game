// Lantern League — tuning and constants. One place for every number the
// game balances on: pitch size, teams, physics, match length, AI temper.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch, in canvas pixels. Goals sit just outside the left/right lines.
export const PITCH = { x: 70, y: 108, w: 1140, h: 540 };
export const GOAL_HALF = 52; // half the mouth height, in pixels
export const GOAL_DEPTH = 26;
export const MATCH_SECONDS = 120; // a full match lasts two minutes

// Player physics (pixels per second).
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 215;
export const SPRINT_SPEED = 305;
export const DRIBBLE_SPEED = 195;
export const SPRINT_DRAIN = 26; // stamina per second while sprinting
export const STAMINA_REGEN = 14; // stamina per second while not sprinting
export const LOW_STAMINA_SPEED = 0.82; // speed factor when stamina is spent

// Ball physics.
export const BALL_FRICTION = 0.62; // exponential damping per second
export const BALL_STOP = 12; // below this speed the ball is still
export const PASS_SPEED = 470;
export const SHOT_SPEED_MIN = 640;
export const SHOT_SPEED_MAX = 980;
export const SHOT_CHARGE_TIME = 0.9; // seconds holding shoot to full power
export const BALL_GRAVITY = 520; // pulls a rising shot back down

// Steals and tackles.
export const STEAL_RADIUS = 26;
export const STEAL_TIME = 0.34; // seconds pressed against a carrier to steal
export const TACKLE_COOLDOWN = 0.7;

// Goal kick / throw-in / corner restarts.
export const RESTART_PAUSE = 1.1;

// The two teams. Original names, kits and home colours.
export const HOME = {
  key: 'home',
  name: 'EMBER FOXES',
  short: 'FOX',
  kit: '#e5484d',
  kitDark: '#a92c30',
  trim: '#ffd166',
  attackDir: 1, // attacks the right-hand goal
};
export const AWAY = {
  key: 'away',
  name: 'TIDE SHARKS',
  short: 'SHK',
  kit: '#2f7fd0',
  kitDark: '#1d4f86',
  trim: '#7fe3ff',
  attackDir: -1, // attacks the left-hand goal
};

// Five-a-side roles, as fractions across the team's own half. x runs from
// the team's own goal (0) to the opponent's goal (1); y runs top (0) to
// bottom (1). The goalkeeper stays home; the forward leads the line.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, num: 1 },
  { role: 'DF', x: 0.26, y: 0.24, num: 2 },
  { role: 'DF', x: 0.26, y: 0.76, num: 3 },
  { role: 'MF', x: 0.5, y: 0.5, num: 8 },
  { role: 'FW', x: 0.72, y: 0.5, num: 9 },
];

export const TEAM_SIZE = 5;

// Crowd and atmosphere.
export const CROWD_ROWS = 3;
export const LANTERN_COUNT = 14;
