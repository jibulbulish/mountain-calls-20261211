// Keyboard and pointer input for a turn-based game. One keypress is one turn: movement
// keys queue a single action, taken once by the loop, so a press between two frames is
// never lost and never counted twice. Throwing a stone is two keys: T, then a direction.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_NEW = 4;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let actions = 0;
  let move = null;
  let waitingThrow = false;
  let pendingAction = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (PAUSE.has(event.code)) {
      actions |= ACTION_PAUSE;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyN') {
      actions |= ACTION_NEW;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyQ') { pendingAction = { type: 'potion' }; event.preventDefault(); return; }
    if (event.code === 'KeyR') { pendingAction = { type: 'rest' }; event.preventDefault(); return; }
    if (event.code === 'Period' || event.code === 'Numpad5') { pendingAction = { type: 'wait' }; event.preventDefault(); return; }
    if (event.code === 'KeyT') { waitingThrow = true; event.preventDefault(); return; }
    const dir = MOVES[event.code];
    if (dir) {
      if (waitingThrow) {
        waitingThrow = false;
        pendingAction = { type: 'throw', dx: dir[0], dy: dir[1] };
      } else {
        move = { type: 'move', dx: dir[0], dy: dir[1] };
      }
      event.preventDefault();
    }
  });
  window.addEventListener('blur', () => {
    move = null;
    waitingThrow = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    const rect = target.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (target.__cellAt) {
      const cell = target.__cellAt(x, y);
      if (cell) pendingAction = { type: 'click', x: cell.x, y: cell.y };
    }
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The next turn action queued by the keys (or null). One action per call. */
    takeAction() {
      const a = pendingAction || move;
      pendingAction = null;
      move = null;
      return a;
    },
    isThrowArmed() {
      return waitingThrow;
    },
  };
}
