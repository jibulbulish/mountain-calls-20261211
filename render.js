// Drawing only: the world's state and the current screen in, pixels out. The whole game
// is one ASCII grid (96x40 cells) painted on a canvas: the map on the left, a side panel
// on the right naming the seed, the region, the quest, the clue and the gear. Flat colours,
// one monospace font, no images, no network.
import { CELL_H, CELL_W, COLS, ENEMIES, FONT, GEAR, MAP_W, PALETTE, PANEL_X, REGIONS, ROWS } from './config.js';
import { regionOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  '.': PALETTE.ground, ',': PALETTE.meadow, '"': PALETTE.pines, T: PALETTE.tree,
  '^': PALETTE.peak, '#': PALETTE.rock, '~': PALETTE.stream, _: PALETTE.ice,
  '=': PALETTE.chasm, ' ': PALETTE.dim, S: PALETTE.shrine, '?': PALETTE.waystone,
  '·': PALETTE.path,
};

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width) {
      lines.push(line.trim());
      line = word;
    } else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    const fieldW = COLS * CELL_W;
    const fieldH = ROWS * CELL_H;
    view.scale = Math.min(width / fieldW, height / fieldH);
    view.x = (width - fieldW * view.scale) / 2;
    view.y = (height - fieldH * view.scale) / 2;
  }

  function cell(ch, cx, cy, color, bg) {
    const x = cx * CELL_W;
    const y = cy * CELL_H;
    if (bg) {
      context.fillStyle = bg;
      context.fillRect(x, y, CELL_W, CELL_H);
    }
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(ch, x + CELL_W / 2, y + CELL_H / 2 + 1);
  }

  function panelText(text, cx, cy, color, align) {
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'middle';
    context.fillText(text, cx * CELL_W, cy * CELL_H + CELL_H / 2 + 1);
  }

  function drawMap(state) {
    const p = state.player;
    const inDark = regionOf(p.x, p.y) === 4 && !state.gear.lantern;
    for (let y = 0; y < 40; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const t = state.grid[y][x];
        const dist = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (inDark && dist > 3) {
          cell(' ', x, y, PALETTE.dim, PALETTE.dark);
          continue;
        }
        const bg = t === ' ' ? PALETTE.dark : (t === '_' ? '#1a2b33' : (t === '=' ? '#241a12' : null));
        cell(t, x, y, TILE_COLORS[t] || PALETTE.ground, bg);
      }
    }
    // Items.
    for (const it of state.items) {
      if (it.taken) continue;
      const dist = Math.abs(it.x - p.x) + Math.abs(it.y - p.y);
      if (inDark && dist > 3) continue;
      let ch = '*';
      let color = PALETTE.gear;
      if (it.kind === 'potion') { ch = '!'; color = PALETTE.potion; }
      else if (it.kind === 'stones') { ch = 'o'; color = PALETTE.stones; }
      else if (it.kind === 'relic') { ch = 'R'; color = PALETTE.relic; }
      else if (it.kind === 'curse') { ch = 'C'; color = PALETTE.curse; }
      cell(ch, it.x, it.y, color, null);
    }
    // Hermit.
    if (state.hermit) {
      const dist = Math.abs(state.hermit.x - p.x) + Math.abs(state.hermit.y - p.y);
      if (!inDark || dist <= 3) cell('h', state.hermit.x, state.hermit.y, PALETTE.hermit, null);
    }
    // Enemies.
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (inDark && dist > 3) continue;
      cell(e.ch, e.x, e.y, ENEMIES[e.type].color, null);
    }
    // The player.
    cell('@', p.x, p.y, PALETTE.player, null);
  }

  function drawPanel(state, screen) {
    const px = PANEL_X;
    const pw = COLS - PANEL_X;
    context.fillStyle = PALETTE.panelBg;
    context.fillRect(px * CELL_W, 0, pw * CELL_W, ROWS * CELL_H);
    context.fillStyle = PALETTE.border;
    context.fillRect(px * CELL_W, 0, 1, ROWS * CELL_H);
    let y = 1;
    // Nothing in the panel may run into the legend pinned at the bottom (rows 32+):
    // every writer stops at row 32, so a full panel truncates instead of overlapping.
    const head = (text) => { if (y >= ROWS - 8) return; panelText(text, px + 1, y, PALETTE.accent, 'left'); y += 1; };
    const line = (text, color) => { if (y >= ROWS - 8) return; panelText(text, px + 1, y, color || PALETTE.text, 'left'); y += 1; };
    const blank = () => { y += 1; };
    const rule = () => {
      if (y >= ROWS - 8) return;
      context.fillStyle = PALETTE.border;
      context.fillRect(px * CELL_W + CELL_W, y * CELL_H + CELL_H / 2, (pw - 2) * CELL_W, 1);
      y += 1;
    };
    head('WHEN THE MOUNTAIN CALLS');
    line('an ASCII roguelike', PALETTE.muted);
    rule();
    line(`Seed ${state.seed}`);
    const r = regionOf(state.player.x, state.player.y);
    line(`Region ${r + 1}/9 — ${REGIONS[r].name}`);
    line(`Turn ${state.turn}   Kills ${state.stats.kills}`);
    blank();
    // HP bar.
    const hp = state.player.hp;
    const max = state.player.maxHp;
    const filled = Math.max(0, Math.min(14, Math.round((hp / max) * 14)));
    line(`HP ${hp}/${max} [${'#'.repeat(filled)}${'-'.repeat(14 - filled)}]`, hp <= 6 ? PALETTE.hp : PALETTE.heal);
    line(`Draughts (!) ${state.potions}   Stones (o) ${state.stones}`);
    if (regionOf(state.player.x, state.player.y) === 4 && !state.gear.lantern) line('DARK — you need a lantern!', PALETTE.hp);
    if (regionOf(state.player.x, state.player.y) === 6 && !state.gear.cloak) line('BLIZZARD — you need a cloak!', PALETTE.hp);
    rule();
    head('QUEST');
    for (const l of wrap(state.quest.title, pw - 2)) line(l);
    for (const l of wrap(questLine(state), pw - 2)) line(l, PALETTE.muted);
    blank();
    head('CLUE');
    if (state.clueFound) {
      for (const l of wrap(state.quest.clue, pw - 2)) line(l, PALETTE.waystone);
    } else line('— find the waystone (?) —', PALETTE.dim);
    blank();
    head('GEAR');
    let anyGear = false;
    for (const key of Object.keys(GEAR)) {
      if (state.gear[key]) { line(`[x] ${GEAR[key].name}`, PALETTE.gear); anyGear = true; }
    }
    if (!anyGear) line('— none yet; gear opens the way —', PALETTE.dim);
    if (state.changedPass) {
      blank();
      head('THE PASS CHANGED');
      for (const l of wrap('Rockfall sealed the old trail. A goat path opened elsewhere.', pw - 2)) line(l, PALETTE.accent);
    }
    rule();
    head('LOG');
    // The log is capped so it can never run into the legend pinned at the bottom:
    // at most the last 8 wrapped lines, and never past row 32.
    const tail = state.log.slice(-7);
    let rendered = [];
    for (const msg of tail) rendered.push(...wrap(msg, pw - 2));
    rendered = rendered.slice(-8);
    for (const l of rendered) {
      if (y >= ROWS - 8) break;
      line(l, PALETTE.muted);
    }
    // Legend pinned to the bottom.
    const legend = [
      '@ you   w wolf   g goat',
      'b bandit   W wraith   B beast',
      '! draught   * gear   o stones',
      '? waystone   S shrine',
      '^ peak   # rock   _ ice',
      '= chasm   ~ stream   . trail',
    ];
    let ly = ROWS - legend.length - 1;
    context.fillStyle = PALETTE.border;
    context.fillRect(px * CELL_W + CELL_W, ly * CELL_H - 4, (pw - 2) * CELL_W, 1);
    for (const l of legend) { panelText(l, px + 1, ly, PALETTE.dim, 'left'); ly += 1; }
    panelText('Arrows/WASD move · . wait', px + 1, ROWS - 1, PALETTE.dim, 'left');
  }

  function questLine(state) {
    if (state.questType === 'relic') {
      if (state.objectiveDone) return 'Relic recovered — return to the shrine in Pinefoot (1)!';
      return state.clueFound ? 'Find the Sun Relic in the Old Shrine (8).' : 'Find the Sun Relic — where? Read the waystone.';
    }
    if (state.questType === 'curse') {
      if (state.objectiveDone) return 'Curse broken — return to the shrine in Pinefoot (1)!';
      return `Smash the curse-stones: ${state.curseSmashed}/3.${state.clueFound ? ' (Pines 3, Crag 6, Summit 9)' : ' Find the waystone first.'}`;
    }
    if (state.objectiveDone) return 'Beast slain — return to the shrine in Pinefoot (1)!';
    return state.clueFound ? 'Slay the Beast on the Summit (9).' : 'Drive out the Beast — where? Read the waystone.';
  }

  const MOUNTAIN = [
    '              /\\',
    '             /  \\        /\\',
    '            /    \\      /  \\      /\\',
    '           /      \\    /    \\    /  \\',
    '          /   /\\   \\  /      \\  /    \\',
    '         /   /  \\   \\/   /\\   \\/      \\',
    '        /   /    \\      /  \\      /\\   \\',
    '       /___/      \\____/    \\____/  \\___\\',
  ];

  function drawTitle(state, best) {
    context.fillStyle = PALETTE.mapBg;
    context.fillRect(0, 0, MAP_W * CELL_W, ROWS * CELL_H);
    context.font = `15px ${FONT}`;
    let y = 3;
    for (const row of MOUNTAIN) {
      context.fillStyle = PALETTE.peak;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(row, (MAP_W * CELL_W) / 2, y * CELL_H + CELL_H / 2);
      y += 1;
    }
    y += 1;
    const title = (text, color, size) => {
      context.font = `${size || 28}px ${FONT}`;
      context.fillStyle = color;
      context.textAlign = 'center';
      context.fillText(text, (MAP_W * CELL_W) / 2, y * CELL_H + CELL_H / 2);
      y += 2;
    };
    title('WHEN THE MOUNTAIN CALLS', PALETTE.title, 30);
    y += 1;
    context.font = `15px ${FONT}`;
    const lines = [
      `Seed ${state.seed} — one pass, one quest, one life.`,
      '',
      state.quest.title,
      ...wrap(state.quest.intro, 58),
      '',
      'Nine regions stand between you and the far side.',
      'Gear opens the way: crampons, rope, lantern, cloak.',
      'The pass changes behind you. Death ends the run.',
      '',
      `Best run: ${best} turn${best === 1 ? '' : 's'} to finish (fewest wins).`,
      '',
      'Press SPACE or click to begin.',
      'Move: arrows / WASD / HJKL · . wait · R rest · Q drink',
      'T + direction: throw a stone · P pause · N new seed',
    ];
    for (const l of lines) {
      context.fillStyle = l === state.quest.title ? PALETTE.accent : PALETTE.text;
      context.textAlign = 'center';
      context.fillText(l, (MAP_W * CELL_W) / 2, y * CELL_H + CELL_H / 2);
      y += 1;
    }
  }

  function drawEnd(state, won, best) {
    context.fillStyle = 'rgba(11, 14, 20, 0.88)';
    context.fillRect(0, 0, MAP_W * CELL_W, ROWS * CELL_H);
    context.font = `15px ${FONT}`;
    let y = 8;
    const title = (text, color, size) => {
      context.font = `${size || 28}px ${FONT}`;
      context.fillStyle = color;
      context.textAlign = 'center';
      context.fillText(text, (MAP_W * CELL_W) / 2, y * CELL_H + CELL_H / 2);
      y += 2;
    };
    if (won) title('THE MOUNTAIN LETS YOU GO', PALETTE.accent, 30);
    else title('THE MOUNTAIN KEEPS YOU', PALETTE.hp, 30);
    y += 1;
    const lines = won ? [
      state.quest.title + ' — done.',
      '',
      `Turns: ${state.turn}   Kills: ${state.stats.kills}   Regions visited: ${state.stats.regionsVisited.length}/9`,
      `Gear found: ${state.stats.gearFound}/6   Best: ${best} turns`,
      state.changedPass ? 'The pass changed behind you — and you came back through it.' : '',
      '',
      'Press SPACE or click to climb again (N for a new seed).',
    ] : [
      `You died — ${state.causeOfDeath}.`,
      '',
      state.quest.title,
      `Turns: ${state.turn}   Kills: ${state.stats.kills}   Regions visited: ${state.stats.regionsVisited.length}/9`,
      `Quest: ${questLine(state)}`,
      '',
      'Death ends the run. Press SPACE or click to try again (N for a new seed).',
    ];
    for (const l of lines) {
      if (!l) { y += 1; continue; }
      context.font = `15px ${FONT}`;
      context.fillStyle = PALETTE.text;
      context.textAlign = 'center';
      context.fillText(l, (MAP_W * CELL_W) / 2, y * CELL_H + CELL_H / 2);
      y += 1;
    }
  }

  function drawPaused() {
    context.fillStyle = 'rgba(11, 14, 20, 0.85)';
    context.fillRect(0, 0, MAP_W * CELL_W, ROWS * CELL_H);
    context.font = `28px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('Paused — press P to go on', (MAP_W * CELL_W) / 2, (ROWS * CELL_H) / 2);
  }

  /** Paint one frame: the map and the panel, then a screen overlay when not playing. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.font = `15px ${FONT}`;
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      drawPanel(state, screen);
      return;
    }
    drawMap(state);
    drawPanel(state, screen);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_WIN) drawEnd(state, true, best);
    else if (screen === SCREEN_OVER) drawEnd(state, false, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
