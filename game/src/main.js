// Boot and the turn loop: one keypress is one turn. The game moves between five
// screens: title, play, paused, win and game over. The world advances only when the
// player acts, so the loop only repaints after an action (or a screen change).
//
// ?seed=N fixes the pass. ?shot=start|play|quest|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, CELL_H, CELL_W, COLS, MAP_W, ROWS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_NEW, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function makeWorld(nextSeed) {
  return createWorld(createRandom(nextSeed), nextSeed);
}

let world = makeWorld(seed);
const renderer = createRenderer(canvas);

// Mouse clicks land on map cells: expose the conversion for input.js.
canvas.__cellAt = (px, py) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const fieldW = COLS * CELL_W;
  const fieldH = ROWS * CELL_H;
  const s = Math.min(canvas.width / fieldW, canvas.height / fieldH);
  const ox = (canvas.width - fieldW * s) / 2;
  const oy = (canvas.height - fieldH * s) / 2;
  const fx = (px * scaleX - ox) / s;
  const fy = (py * scaleY - oy) / s;
  const cx = Math.floor(fx / CELL_W);
  const cy = Math.floor(fy / CELL_H);
  if (cx < 0 || cy < 0 || cx >= MAP_W || cy >= ROWS) return null;
  return { x: cx, y: cy };
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

// A handle for headless playtests: the world and the screens, nothing the game needs.
window.__mtc = {
  get world() { return world; },
  get screen() { return currentScreen; },
  newSeed: (s) => { world = makeWorld(s); currentScreen = SCREEN_TITLE; draw(); },
};

let currentScreen = SCREEN_TITLE;
let best = readBest();

function draw() {
  renderer.draw(world.state, currentScreen, best);
}

function runShot(name) {
  const staged = stageShot(name, seed);
  if (staged) {
    world = staged.world;
    const scene = staged;
    let painted = 0;
    function paint() {
      renderer.draw(world.state, scene.screen, scene.best);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    }
    requestAnimationFrame(paint);
  } else {
    window.__shotReady = true;
  }
}

function runGame() {
  const input = createInput(canvas);

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = makeWorld(seed);
    currentScreen = SCREEN_PLAY;
    draw();
    announce(`Playing. ${world.state.quest.title}.`);
  }

  function endRun(won) {
    currentScreen = won ? SCREEN_WIN : SCREEN_OVER;
    if (won && (best === 0 || world.state.turn < best)) {
      best = world.state.turn;
      saveBest(best);
    }
    draw();
    announce(won ? `Quest complete in ${world.state.turn} turns.` : `You died after ${world.state.turn} turns.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_NEW) {
      const nextSeed = Math.floor(Math.random() * 4294967296);
      world = makeWorld(nextSeed);
      currentScreen = SCREEN_TITLE;
      draw();
      announce(`New pass, seed ${nextSeed}. Press Space to begin.`);
      return;
    }
    if (actions & ACTION_CONFIRM && (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_OVER || currentScreen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      draw();
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && currentScreen === SCREEN_PAUSED) {
      currentScreen = SCREEN_PLAY;
      draw();
      announce('Playing.');
      return;
    }
    if (currentScreen !== SCREEN_PLAY) return;
    const action = input.takeAction();
    if (!action) return;
    if (action.type === 'click') {
      const p = world.state.player;
      const dx = action.x - p.x;
      const dy = action.y - p.y;
      if (dx === 0 && dy === 0) {
        world.step({ type: 'wait' });
      } else if (Math.abs(dx) + Math.abs(dy) === 1) {
        world.step({ type: 'move', dx, dy });
      } else {
        // Click further away: walk one step toward it.
        const step = Math.abs(dx) > Math.abs(dy) ? { dx: Math.sign(dx), dy: 0 } : { dx: 0, dy: Math.sign(dy) };
        world.step({ type: 'move', ...step });
      }
    } else {
      world.step(action);
    }
    if (world.state.phase === 'won') endRun(true);
    else if (world.state.phase === 'dead') endRun(false);
    else {
      const last = world.state.log[world.state.log.length - 1];
      if (last) announce(last);
      draw();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      draw();
      announce('Paused.');
    }
  });

  announce(`When the Mountain Calls. ${world.state.quest.title}. Press Space or click to start.`);
  draw();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
