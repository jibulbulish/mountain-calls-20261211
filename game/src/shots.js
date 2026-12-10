// The screenshot scenes behind ?shot=start|play|quest|end. Each one plays the real rules
// forward from a fresh world for a fixed number of turns, steered by a simple director
// (follow the clue, gather the gear that opens the way, fight or flee by health, drink
// when hurt), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { MAP_H, MAP_W } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN, regionOf } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function findTile(state, ch) {
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      if (state.grid[y][x] === ch) return { x, y };
    }
  }
  return null;
}

function enemyAt(state, x, y) {
  for (const e of state.enemies) if (e.alive && e.x === x && e.y === y) return e;
  return null;
}

/** The director: one turn's action for the staged scenes. */
function direct(world) {
  const s = world.state;
  const p = s.player;
  // Drink when hurt.
  if (p.hp <= 10 && s.potions > 0) return { type: 'potion' };
  // An enemy next to us: fight while healthy or while it is nearly dead, flee while hurt.
  let adjacent = null;
  for (const [dx, dy] of DIRS) {
    const e = enemyAt(s, p.x + dx, p.y + dy);
    if (e) { adjacent = { e, dx, dy }; break; }
  }
  if (adjacent) {
    // Desperate when out of draughts: a fight you might win beats a flight that never ends.
    if (p.hp > 10 || adjacent.e.hp <= 8 || s.potions === 0) return { type: 'move', dx: adjacent.dx, dy: adjacent.dy };
    // Flee: the step that puts the most distance between us and the enemy.
    let bestStep = null;
    let bestDist = -1;
    for (const [dx, dy] of DIRS) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (!world.walkable(nx, ny, s.gear) || enemyAt(s, nx, ny)) continue;
      const d = Math.abs(nx - adjacent.e.x) + Math.abs(ny - adjacent.e.y);
      if (d > bestDist) { bestDist = d; bestStep = { dx, dy }; }
    }
    if (bestStep) return { type: 'move', ...bestStep };
    return { type: 'move', dx: adjacent.dx, dy: adjacent.dy };
  }
  // Catch your breath when nothing is close and you are hurt.
  const near = s.enemies.some((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 5);
  if (!near && p.hp < p.maxHp) return { type: 'rest' };
  // Throw a stone at something lined up, while hurt.
  if (s.stones > 0 && p.hp <= 10) {
    for (const [dx, dy] of DIRS) {
      for (let d = 2; d <= 4; d += 1) {
        const x = p.x + dx * d;
        const y = p.y + dy * d;
        if (!world.walkable(x, y, s.gear)) break;
        if (enemyAt(s, x, y)) return { type: 'throw', dx, dy };
      }
    }
  }
  // Where to go: the waystone first, then the gear that opens the way, then the quest.
  let target = null;
  if (!s.clueFound) target = findTile(s, '?');
  if (!target) {
    let bestLen = Infinity;
    for (const it of s.items) {
      if (it.taken || it.kind !== 'gear') continue;
      const path = world.findPath(p.x, p.y, it.x, it.y, s.gear);
      if (path && path.length < bestLen) { bestLen = path.length; target = { x: it.x, y: it.y }; }
    }
  }
  if (!target) {
    if (s.objectiveDone) target = { x: s.startShrine.x, y: s.startShrine.y };
    else if (s.questType === 'relic') {
      const relic = s.items.find((it) => it.kind === 'relic' && !it.taken);
      if (relic) target = { x: relic.x, y: relic.y };
    } else if (s.questType === 'curse') {
      const stone = s.items.find((it) => it.kind === 'curse' && !it.taken);
      if (stone) target = { x: stone.x, y: stone.y };
    } else {
      const beast = s.enemies.find((e) => e.type === 'beast' && e.alive);
      if (beast) target = { x: beast.x, y: beast.y };
    }
  }
  if (!target) return { type: 'wait' };
  const path = world.findPath(p.x, p.y, target.x, target.y, s.gear);
  if (path && path.length > 0) {
    const next = path[0];
    return { type: 'move', dx: next.x - p.x, dy: next.y - p.y };
  }
  // No route with the gear we carry: step toward the target anyway (a wall costs no turn,
  // so the staging loop's stall guard will wait instead).
  const dx = target.x > p.x ? 1 : target.x < p.x ? -1 : 0;
  const dy = target.y > p.y ? 1 : target.y < p.y ? -1 : 0;
  if (dx !== 0 && world.walkable(p.x + dx, p.y, s.gear)) return { type: 'move', dx, dy: 0 };
  if (dy !== 0 && world.walkable(p.x, p.y + dy, s.gear)) return { type: 'move', dx: 0, dy };
  return { type: 'wait' };
}

/** Play the director forward for `maxTurns` turns, or until `stop(world)` is true. */
function playUntil(world, maxTurns, stop) {
  const startTurn = world.state.turn;
  let stalls = 0;
  for (let i = 0; i < maxTurns * 6 && world.state.phase === 'play' && world.state.turn < startTurn + maxTurns; i += 1) {
    if (stop && stop(world)) break;
    const before = world.state.turn;
    world.step(direct(world));
    if (world.state.turn === before) {
      stalls += 1;
      if (stalls > 4) { world.step({ type: 'wait' }); stalls = 0; }
    } else stalls = 0;
  }
}

/**
 * Set up the named scene (start, play, quest or end; any other name is start) on a fresh
 * world for `seed`, and return the world, the screen to draw over it and the best run.
 */
export function stageShot(name, seed) {
  const world = createWorld(createRandom(seed), seed);
  if (name !== 'play' && name !== 'quest' && name !== 'end') {
    return { world, screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    playUntil(world, 70, null);
    return { world, screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'quest') {
    playUntil(world, 500, (w) => w.state.objectiveDone || regionOf(w.state.player.x, w.state.player.y) >= 7);
    // A few more turns toward the quest target, so the frame holds the decision.
    playUntil(world, 6, null);
    return { world, screen: SCREEN_PLAY, best: 0 };
  }
  // end: play to the outcome.
  playUntil(world, 900, null);
  const won = world.state.phase === 'won';
  return { world, screen: won ? SCREEN_WIN : SCREEN_OVER, best: won ? world.state.turn : 0 };
}
