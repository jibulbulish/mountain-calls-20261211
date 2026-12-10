// The game's rules and state, with no drawing and no browser in it: a seeded mountain
// pass of nine connected regions, one @ adventurer, one quest per seed (relic, curse or
// beast), a true clue, gear that gates danger, and a pass that changes on the way back.
// step() takes one keyboard turn and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound.
import { ENEMIES, GEAR, MAP_H, MAP_W, PLAYER, POTION_HEAL, QUESTS, REGIONS, SHIELD_BLOCK, STONE_DMG, STONE_RANGE, SWORD_BONUS } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_PICKUP = 4;
export const EVENT_QUEST = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_CLUE = 64;
export const EVENT_PASS = 128;

const COL_RANGES = [[0, 22], [24, 46], [48, 71]];
const ROW_RANGES = [[0, 11], [13, 24], [26, 39]];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function regionOf(x, y) {
  const c = x < 23 ? 0 : x < 47 ? 1 : 2;
  const r = y < 12 ? 0 : y < 25 ? 1 : 2;
  return r * 3 + c;
}

export function regionBounds(i) {
  const c = i % 3;
  const r = Math.floor(i / 3);
  return { x0: COL_RANGES[c][0], y0: ROW_RANGES[r][0], x1: COL_RANGES[c][1], y1: ROW_RANGES[r][1] };
}

function regionNeighbours(i) {
  const out = [];
  const c = i % 3;
  const r = Math.floor(i / 3);
  if (c > 0) out.push(i - 1);
  if (c < 2) out.push(i + 1);
  if (r > 0) out.push(i - 3);
  if (r < 2) out.push(i + 3);
  return out;
}

export function createWorld(random, seed) {
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill('.'));

  const state = {
    seed,
    grid,
    player: { x: 4, y: 3, hp: PLAYER.hp, maxHp: PLAYER.hp },
    enemies: [],
    items: [],
    hermit: null,
    questType: 'relic',
    quest: QUESTS.relic,
    clueFound: false,
    gear: { crampons: false, rope: false, lantern: false, cloak: false, sword: false, shield: false },
    potions: 1,
    stones: 6,
    log: [],
    turn: 0,
    phase: 'play',
    objectiveDone: false,
    curseSmashed: 0,
    changedPass: false,
    passNote: '',
    causeOfDeath: '',
    stats: { kills: 0, regionsVisited: [0], gearFound: 0 },
    gates: [],
    startShrine: { x: 2, y: 3 },
    questShrine: { x: 35, y: 32 },
  };

  function inBounds(x, y) {
    return x >= 0 && x < MAP_W && y >= 0 && y < MAP_H;
  }
  function tileAt(x, y) {
    return inBounds(x, y) ? grid[y][x] : '#';
  }
  function setTile(x, y, ch) {
    if (inBounds(x, y)) grid[y][x] = ch;
  }
  function enemyAt(x, y) {
    for (const e of state.enemies) if (e.alive && e.x === x && e.y === y) return e;
    return null;
  }
  function itemAt(x, y) {
    for (const it of state.items) if (!it.taken && it.x === x && it.y === y) return it;
    return null;
  }
  function log(msg) {
    state.log.push(msg);
    if (state.log.length > 40) state.log.shift();
  }

  /** A tile the player can step on with the gear they carry (enemies pass no gear). */
  function walkable(x, y, gear) {
    if (!inBounds(x, y)) return false;
    const t = tileAt(x, y);
    if (t === '#' || t === '^' || t === 'T') return false;
    if (t === '_' && !(gear && gear.crampons)) return false;
    if (t === '=' && !(gear && gear.rope)) return false;
    return true;
  }

  /** Breadth-first path from (x0,y0) to (x1,y1); null when unreachable. */
  function findPath(x0, y0, x1, y1, gear) {
    if (!walkable(x1, y1, gear) && !(x1 === x0 && y1 === y0)) return null;
    const prev = new Map();
    const key = (x, y) => y * MAP_W + x;
    const queue = [[x0, y0]];
    prev.set(key(x0, y0), null);
    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      if (cx === x1 && cy === y1) {
        const path = [];
        let k = key(x1, y1);
        while (prev.get(k) !== null) {
          path.unshift({ x: k % MAP_W, y: Math.floor(k / MAP_W) });
          k = prev.get(k);
        }
        return path;
      }
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!walkable(nx, ny, gear) || prev.has(key(nx, ny))) continue;
        prev.set(key(nx, ny), key(cx, cy));
        queue.push([nx, ny]);
      }
    }
    return null;
  }

  function randomFloorInRegion(region, allow) {
    const b = regionBounds(region);
    for (let tries = 0; tries < 200; tries += 1) {
      const x = b.x0 + Math.floor(random() * (b.x1 - b.x0 + 1));
      const y = b.y0 + Math.floor(random() * (b.y1 - b.y0 + 1));
      const t = tileAt(x, y);
      if (!allow.includes(t)) continue;
      if (enemyAt(x, y) || itemAt(x, y)) continue;
      if (Math.abs(x - state.player.x) + Math.abs(y - state.player.y) < 5) continue;
      return { x, y };
    }
    return null;
  }

  function addEnemy(type, x, y) {
    const def = ENEMIES[type];
    state.enemies.push({ type, name: def.name, ch: def.ch, x, y, hp: def.hp, maxHp: def.hp, dmg: def.dmg, chase: def.chase, alive: true });
  }
  function addItem(kind, x, y, extra) {
    state.items.push({ kind, x, y, taken: false, ...(extra || {}) });
  }

  function build() {
    // Base ground with meadow and pine scatter.
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const r = random();
        if (r < 0.1) grid[y][x] = ',';
        else if (r < 0.16) grid[y][x] = '"';
        else if (r < 0.19) grid[y][x] = 'T';
      }
    }
    // Region flavour: meadow, pines, peaks, dark floor, blizzard ground.
    const b2 = regionBounds(1);
    for (let y = b2.y0; y <= b2.y1; y += 1) for (let x = b2.x0; x <= b2.x1; x += 1) if (random() < 0.35) grid[y][x] = ',';
    const b3 = regionBounds(2);
    for (let y = b3.y0; y <= b3.y1; y += 1) for (let x = b3.x0; x <= b3.x1; x += 1) if (random() < 0.3) grid[y][x] = '"';
    const b9 = regionBounds(8);
    for (let y = b9.y0; y <= b9.y1; y += 1) for (let x = b9.x0; x <= b9.x1; x += 1) if (random() < 0.22) grid[y][x] = '^';
    const b5 = regionBounds(4);
    for (let y = b5.y0; y <= b5.y1; y += 1) for (let x = b5.x0; x <= b5.x1; x += 1) grid[y][x] = ' ';
    const b7 = regionBounds(6);
    for (let y = b7.y0; y <= b7.y1; y += 1) for (let x = b7.x0; x <= b7.x1; x += 1) if (random() < 0.14) grid[y][x] = '^';
    // A stream winds through Pinefoot and the Meadow.
    let sx = 6;
    for (let y = 2; y < 11; y += 1) {
      sx += Math.floor(random() * 3) - 1;
      sx = Math.max(2, Math.min(20, sx));
      setTile(sx, y, '~');
      if (random() < 0.5) setTile(sx + 1, y, '~');
    }
    // Region borders: rock walls with seeded gates between every adjacent pair.
    for (let y = 0; y < MAP_H; y += 1) { setTile(23, y, '#'); setTile(47, y, '#'); }
    for (let x = 0; x < MAP_W; x += 1) { setTile(x, 12, '#'); setTile(x, 25, '#'); }
    const carveGate = (x, y, ra, rb) => {
      setTile(x, y, '.');
      state.gates.push({ x, y, ra, rb });
    };
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        const ra = r * 3 + c;
        const rb = ra + 1;
        const ys = ROW_RANGES[r];
        for (let g = 0; g < 2; g += 1) {
          const y = ys[0] + 2 + Math.floor(random() * (ys[1] - ys[0] - 3));
          carveGate(23 + c * 24, y, ra, rb);
        }
      }
    }
    for (let c = 0; c < 3; c += 1) {
      for (let r = 0; r < 2; r += 1) {
        const ra = r * 3 + c;
        const rb = ra + 3;
        const xs = COL_RANGES[c];
        for (let g = 0; g < 2; g += 1) {
          const x = xs[0] + 2 + Math.floor(random() * (xs[1] - xs[0] - 3));
          carveGate(x, 12 + r * 13, ra, rb);
        }
      }
    }
    // Icefall Shelf (region 4): a solid ice band seals its eastern half — crampons open it.
    const b4 = regionBounds(3);
    for (let y = b4.y0; y <= b4.y1; y += 1) for (let x = 18; x <= 22; x += 1) setTile(x, y, '_');
    // Goat Crag (region 6): a crevasse cuts the region in two — a rope opens it.
    const b6 = regionBounds(5);
    for (let y = 19; y <= 21; y += 1) for (let x = b6.x0; x <= b6.x1; x += 1) setTile(x, y, '=');
    // Shrines: the start shrine in Pinefoot, the old shrine in region 8.
    setTile(state.startShrine.x, state.startShrine.y, 'S');
    setTile(state.questShrine.x, state.questShrine.y, 'S');
    // The quest, the clue and the gear.
    const questKeys = ['relic', 'curse', 'beast'];
    state.questType = questKeys[Math.floor(random() * 3)];
    state.quest = QUESTS[state.questType];
    const ws = randomFloorInRegion(1, ['.', ',', '~']);
    if (ws) setTile(ws.x, ws.y, '?');
    const hermit = randomFloorInRegion(2, ['.', ',', '"']);
    if (hermit) state.hermit = { x: hermit.x, y: hermit.y };
    const gearSpots = [
      ['crampons', 1], ['sword', 1], ['rope', 2], ['lantern', 3], ['cloak', 5], ['shield', 5],
    ];
    for (const [gearKey, region] of gearSpots) {
      let spot = null;
      if (gearKey === 'lantern') spot = randomFloorInRegion(region, ['.', ',', '"']);
      else if (gearKey === 'cloak') {
        // North of the crevasse: reachable without the rope.
        for (let tries = 0; tries < 100 && !spot; tries += 1) {
          const x = 48 + Math.floor(random() * 24);
          const y = 13 + Math.floor(random() * 6);
          if (tileAt(x, y) === '.' && !itemAt(x, y)) spot = { x, y };
        }
      } else if (gearKey === 'shield') {
        // South of the crevasse: needs the rope to reach.
        for (let tries = 0; tries < 100 && !spot; tries += 1) {
          const x = 48 + Math.floor(random() * 24);
          const y = 22 + Math.floor(random() * 3);
          if (tileAt(x, y) === '.' && !itemAt(x, y)) spot = { x, y };
        }
      } else spot = randomFloorInRegion(region, ['.', ',', '"', '~']);
      if (spot) addItem('gear', spot.x, spot.y, { gear: gearKey });
    }
    for (let i = 0; i < 5; i += 1) {
      const spot = randomFloorInRegion(1 + Math.floor(random() * 8), ['.', ',', '"', '~', ' ']);
      if (spot) addItem('potion', spot.x, spot.y);
    }
    for (const region of [0, 1, 4]) {
      const spot = randomFloorInRegion(region, ['.', ',', '"', '~', ' ']);
      if (spot) addItem('stones', spot.x, spot.y);
    }
    if (state.questType === 'relic') {
      addItem('relic', state.questShrine.x, state.questShrine.y);
    } else if (state.questType === 'curse') {
      const spots = [randomFloorInRegion(2, ['.', ',', '"']), null, randomFloorInRegion(8, ['.', ',', '"'])];
      for (let tries = 0; tries < 100 && !spots[1]; tries += 1) {
        const x = 48 + Math.floor(random() * 24);
        const y = 22 + Math.floor(random() * 3);
        if (tileAt(x, y) === '.' && !itemAt(x, y)) spots[1] = { x, y };
      }
      for (const spot of spots) if (spot) addItem('curse', spot.x, spot.y);
    }
    // Enemies, seeded per region.
    const spawns = [
      ['wolf', 0], ['wolf', 1], ['wolf', 1], ['goat', 1], ['wolf', 2], ['goat', 2], ['bandit', 2],
      ['wolf', 3], ['sprite', 3], ['sprite', 3], ['wraith', 4], ['wraith', 4], ['wraith', 4],
      ['goat', 5], ['goat', 5], ['bandit', 5], ['sprite', 6], ['sprite', 6], ['wolf', 6],
      ['bandit', 7], ['wraith', 7], ['wolf', 8], ['wolf', 8],
    ];
    for (const [type, region] of spawns) {
      const spot = randomFloorInRegion(region, ['.', ',', '"', '~', ' ']);
      if (spot) addEnemy(type, spot.x, spot.y);
    }
    if (state.questType === 'beast') {
      const spot = randomFloorInRegion(8, ['.', ',', '"']);
      if (spot) addEnemy('beast', spot.x, spot.y);
      else addEnemy('beast', 60, 30);
    }
    log(`Seed ${seed} — ${state.quest.title}.`);
    log('Find the waystone (?) in the Meadow — it knows the way.');
  }

  function visitRegion() {
    const r = regionOf(state.player.x, state.player.y);
    if (!state.stats.regionsVisited.includes(r)) {
      state.stats.regionsVisited.push(r);
      log(`Region ${r + 1}/9 — ${REGIONS[r].name}.`);
    }
  }

  function objectiveText() {
    if (state.questType === 'relic') {
      if (state.objectiveDone) return 'Relic recovered — return to the shrine in Pinefoot (region 1)!';
      return state.clueFound ? 'Find the Sun Relic in the Old Shrine (region 8).' : 'Find the Sun Relic — where? Read the waystone.';
    }
    if (state.questType === 'curse') {
      if (state.objectiveDone) return 'Curse broken — return to the shrine in Pinefoot (region 1)!';
      return `Smash the curse-stones: ${state.curseSmashed}/3.${state.clueFound ? ' (Pines 3, Crag 6, Summit 9)' : ' Find the waystone first.'}`;
    }
    if (state.objectiveDone) return 'Beast slain — return to the shrine in Pinefoot (region 1)!';
    return state.clueFound ? 'Slay the Beast on the Summit (region 9).' : 'Drive out the Beast — where? Read the waystone.';
  }

  function die(cause) {
    state.phase = 'dead';
    state.causeOfDeath = cause;
    log(`You died — ${cause}.`);
  }

  function changePass() {
    // Rockfall seals one gate on the way home; a goat path opens elsewhere; wolves move in.
    const here = regionOf(state.player.x, state.player.y);
    // Region path home (BFS over the 3x3 region graph).
    const prev = new Map([[here, null]]);
    const queue = [here];
    while (queue.length > 0 && !prev.has(0)) {
      const cur = queue.shift();
      for (const n of regionNeighbours(cur)) {
        if (!prev.has(n)) { prev.set(n, cur); queue.push(n); }
      }
    }
    let next = 0;
    let k = 0;
    while (prev.get(k) !== null && prev.get(k) !== here) k = prev.get(k);
    next = k === here ? 0 : k;
    const pathEdges = new Set();
    let node = 0;
    while (prev.get(node) !== null) { pathEdges.add(`${Math.min(node, prev.get(node))}-${Math.max(node, prev.get(node))}`); node = prev.get(node); }
    const edgeKey = (a, b) => `${Math.min(a, b)}-${Math.max(a, b)}`;
    const homeGates = state.gates.filter((g) => edgeKey(g.ra, g.rb) === edgeKey(here, next) && !enemyAt(g.x, g.y) && !(state.player.x === g.x && state.player.y === g.y));
    if (homeGates.length > 0) {
      const gate = homeGates[Math.floor(random() * homeGates.length)];
      setTile(gate.x, gate.y, '#');
      state.gates = state.gates.filter((g) => g !== gate);
    }
    // Open a goat path on a border off the way home.
    const otherEdges = [];
    for (let a = 0; a < 9; a += 1) for (const b of regionNeighbours(a)) if (a < b && !pathEdges.has(edgeKey(a, b))) otherEdges.push([a, b]);
    if (otherEdges.length > 0) {
      const [a, b] = otherEdges[Math.floor(random() * otherEdges.length)];
      let gx = -1;
      let gy = -1;
      if (Math.abs(a - b) === 1) {
        // Vertical wall between them.
        const wallX = 23 + Math.min(a, b) % 3 * 24;
        const ys = ROW_RANGES[Math.floor(a / 3)];
        gx = wallX;
        gy = ys[0] + 1 + Math.floor(random() * (ys[1] - ys[0] - 1));
      } else {
        const wallY = 12 + Math.min(Math.floor(a / 3), Math.floor(b / 3)) * 13;
        const xs = COL_RANGES[a % 3];
        gy = wallY;
        gx = xs[0] + 1 + Math.floor(random() * (xs[1] - xs[0] - 1));
      }
      if (inBounds(gx, gy) && tileAt(gx, gy) === '#') {
        setTile(gx, gy, '·');
        state.gates.push({ x: gx, y: gy, ra: a, rb: b, goat: true });
        for (let i = 0; i < 3; i += 1) {
          const spot = randomFloorInRegion(a, ['.', ',', '"', '~', ' ']);
          if (spot) addEnemy('wolf', spot.x, spot.y);
        }
      }
    }
    state.changedPass = true;
    state.passNote = 'THE PASS HAS CHANGED: rockfall sealed the old trail — a goat path opened elsewhere. Wolves move in.';
    log(state.passNote);
  }

  function completeObjective() {
    state.objectiveDone = true;
    changePass();
  }

  function resolveTile() {
    let events = 0;
    const p = state.player;
    const it = itemAt(p.x, p.y);
    if (it) {
      if (it.kind === 'gear') {
        it.taken = true;
        state.gear[it.gear] = true;
        state.stats.gearFound += 1;
        log(`You take the ${GEAR[it.gear].name} — ${GEAR[it.gear].desc}.`);
        events |= EVENT_PICKUP;
      } else if (it.kind === 'potion') {
        if (state.potions < 5) {
          it.taken = true;
          state.potions += 1;
          log('You pocket a healing draught (!). Press Q to drink.');
          events |= EVENT_PICKUP;
        } else log('Your pack is full of draughts.');
      } else if (it.kind === 'stones') {
        it.taken = true;
        state.stones += 4;
        log('You gather throwing stones (o). Press T then a direction to throw.');
        events |= EVENT_PICKUP;
      } else if (it.kind === 'relic') {
        it.taken = true;
        log('You lift the SUN RELIC — it burns warm. The mountain groans...');
        completeObjective();
        events |= EVENT_QUEST | EVENT_PASS;
      } else if (it.kind === 'curse') {
        it.taken = true;
        state.curseSmashed += 1;
        log(`You smash a curse-stone! (${state.curseSmashed}/3)`);
        events |= EVENT_PICKUP;
        if (state.curseSmashed >= 3) {
          log('The curse breaks — the pass shudders...');
          completeObjective();
          events |= EVENT_QUEST | EVENT_PASS;
        }
      }
    }
    if (tileAt(p.x, p.y) === '?') {
      if (!state.clueFound) {
        state.clueFound = true;
        setTile(p.x, p.y, '.');
        log(`WAYSTONE: "${state.quest.clue}"`);
        events |= EVENT_CLUE;
      }
    }
    if (state.objectiveDone && p.x === state.startShrine.x && p.y === state.startShrine.y) {
      state.phase = 'won';
      log('You return to Pinefoot — the quest is done!');
      events |= EVENT_WIN;
    }
    return events;
  }

  function playerAttack(enemy) {
    const dmg = PLAYER.dmg + Math.floor(random() * PLAYER.dmgVar) + (state.gear.sword ? SWORD_BONUS : 0);
    enemy.hp -= dmg;
    log(`You hit the ${enemy.name} for ${dmg}.`);
    if (enemy.hp <= 0) {
      enemy.alive = false;
      state.stats.kills += 1;
      log(`You slay the ${enemy.name}!`);
      if (enemy.type === 'beast') {
        completeObjective();
        return EVENT_KILL | EVENT_QUEST | EVENT_PASS;
      }
      return EVENT_KILL;
    }
    return 0;
  }

  function enemiesAct() {
    let events = 0;
    for (const e of state.enemies) {
      if (!e.alive || state.phase !== 'play') continue;
      const p = state.player;
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (dist === 1) {
        const raw = Math.max(1, e.dmg + Math.floor(random() * 3) - 1);
        const dmg = Math.max(1, raw - (state.gear.shield ? SHIELD_BLOCK : 0));
        p.hp -= dmg;
        log(`The ${e.name} hits you for ${dmg}.`);
        events |= EVENT_HIT;
        if (p.hp <= 0) { die(`slain by the ${e.name}`); events |= EVENT_OVER; return events; }
        continue;
      }
      let step = null;
      if (dist <= e.chase) {
        let best = dist;
        for (const [dx, dy] of DIRS) {
          const nx = e.x + dx;
          const ny = e.y + dy;
          if (!walkable(nx, ny, null) || enemyAt(nx, ny) || (nx === p.x && ny === p.y)) continue;
          const d = Math.abs(nx - p.x) + Math.abs(ny - p.y);
          if (d < best) { best = d; step = [dx, dy]; }
        }
      } else if (random() < 0.5) {
        const [dx, dy] = DIRS[Math.floor(random() * 4)];
        const nx = e.x + dx;
        const ny = e.y + dy;
        if (walkable(nx, ny, null) && !enemyAt(nx, ny) && !(nx === p.x && ny === p.y)) step = [dx, dy];
      }
      if (step) { e.x += step[0]; e.y += step[1]; }
    }
    return events;
  }

  function hazards() {
    let events = 0;
    const p = state.player;
    if (regionOf(p.x, p.y) === 6 && !state.gear.cloak && state.turn % 4 === 0 && state.turn > 0) {
      p.hp -= 1;
      log('The blizzard bites you (-1 HP). A wool cloak would help.');
      events |= EVENT_HIT;
      if (p.hp <= 0) { die('frozen in the blizzard'); events |= EVENT_OVER; }
    }
    return events;
  }

  function doMove(dx, dy) {
    const p = state.player;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (!inBounds(nx, ny)) return 0;
    const enemy = enemyAt(nx, ny);
    if (enemy) {
      state.turn += 1;
      let events = playerAttack(enemy);
      events |= enemiesAct();
      events |= hazards();
      return events;
    }
    if (state.hermit && state.hermit.x === nx && state.hermit.y === ny) {
      log('Hermit: "Ice bites bare boots — crampons. The Hollow swallows light — a lantern. The storm? Wool, child. Wool."');
      return 0;
    }
    if (!walkable(nx, ny, state.gear)) {
      const t = tileAt(nx, ny);
      if (t === '_') log('The ice is too slick to cross — you need spiked crampons.');
      else if (t === '=') log('A crevasse blocks the way — you need a stout rope.');
      else if (t === 'T' || t === '^') log('No way through there.');
      else log('Solid rock. No way through.');
      return 0;
    }
    p.x = nx;
    p.y = ny;
    state.turn += 1;
    visitRegion();
    let events = resolveTile();
    if (state.phase === 'won') return events | EVENT_WIN;
    events |= enemiesAct();
    events |= hazards();
    if (state.phase === 'dead') events |= EVENT_OVER;
    return events;
  }

  function doThrow(dx, dy) {
    if (state.stones <= 0) { log('No throwing stones left.'); return 0; }
    const p = state.player;
    let target = null;
    for (let d = 1; d <= STONE_RANGE; d += 1) {
      const x = p.x + dx * d;
      const y = p.y + dy * d;
      if (!inBounds(x, y) || !walkable(x, y, state.gear)) break;
      const e = enemyAt(x, y);
      if (e) { target = e; break; }
    }
    if (!target) { log('No target in that line.'); return 0; }
    state.stones -= 1;
    state.turn += 1;
    const dmg = STONE_DMG + Math.floor(random() * 2);
    target.hp -= dmg;
    log(`You throw a stone at the ${target.name} for ${dmg}.`);
    let events = 0;
    if (target.hp <= 0) {
      target.alive = false;
      state.stats.kills += 1;
      log(`You slay the ${target.name} with a stone!`);
      events |= EVENT_KILL;
      if (target.type === 'beast') { completeObjective(); events |= EVENT_QUEST | EVENT_PASS; }
    }
    events |= enemiesAct();
    events |= hazards();
    if (state.phase === 'dead') events |= EVENT_OVER;
    return events;
  }

  /**
   * One keyboard turn. `action` is {type:'move',dx,dy} | {type:'wait'} | {type:'rest'} |
   * {type:'potion'} | {type:'throw',dx,dy}. Bumping a wall or talking costs no turn.
   */
  function step(action) {
    if (state.phase !== 'play') return 0;
    let events = 0;
    if (action.type === 'move') return doMove(action.dx, action.dy);
    if (action.type === 'throw') return doThrow(action.dx, action.dy);
    if (action.type === 'potion') {
      if (state.potions <= 0) { log('No draughts left.'); return 0; }
      if (state.player.hp >= state.player.maxHp) { log('Already at full health.'); return 0; }
      state.potions -= 1;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + POTION_HEAL);
      log(`You drink a draught (+${POTION_HEAL} HP).`);
      state.turn += 1;
      events |= enemiesAct();
      events |= hazards();
    } else if (action.type === 'rest') {
      if (state.player.hp < state.player.maxHp) {
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
        log('You catch your breath (+1 HP) — but the mountain does not wait.');
      } else log('You wait, listening to the wind.');
      state.turn += 1;
      events |= enemiesAct();
      events |= hazards();
    } else {
      // wait
      state.turn += 1;
      events |= enemiesAct();
      events |= hazards();
    }
    if (state.phase === 'dead') events |= EVENT_OVER;
    return events;
  }

  function reset() {
    // Restore the pass exactly as this seed built it: a fresh run on the same seed.
    const s = JSON.parse(JSON.stringify(snapshot));
    for (const k of Object.keys(s)) state[k] = s[k];
  }

  build();
  // The pass as built, so reset() can restore it exactly (same seed, same pass).
  const snapshot = JSON.parse(JSON.stringify(state));
  return { state, step, reset, walkable, findPath, tileAt, regionOf, objectiveText, log };
}
