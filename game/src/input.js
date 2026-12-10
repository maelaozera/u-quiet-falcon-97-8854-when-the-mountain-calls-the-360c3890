// input.js — the keyboard, and nothing else. It turns key presses into
// actions the game loop understands, and queues them one at a time: this is
// a turn-based game, so a held key is one turn per press, never a flood.
//
// Actions: move (a direction), wait, eat, confirm (start, restart, dismiss),
// and choose (an encounter option by its number key). The mouse is only a
// way to click the canvas and take focus; the game is played from the keys.
export const ACTION_MOVE = 'move';
export const ACTION_WAIT = 'wait';
export const ACTION_EAT = 'eat';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_CHOOSE = 'choose';

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  k: [0, -1],
  j: [0, 1],
  h: [-1, 0],
  l: [1, 0],
};

export function createInput(target) {
  const queue = [];
  let attached = false;

  function onKeyDown(event) {
    // Ignore the browser's own keys and anything typed outside the game.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === ' ' || key.startsWith('Arrow')) event.preventDefault();
    if (MOVES[key]) {
      const [dx, dy] = MOVES[key];
      queue.push({ type: ACTION_MOVE, dx, dy });
      return;
    }
    if (key === '.' || key === 'W') queue.push({ type: ACTION_WAIT });
    else if (key === 'r' || key === 'R') queue.push({ type: ACTION_EAT });
    else if (key === 'Enter' || key === ' ') queue.push({ type: ACTION_CONFIRM });
    // Number keys answer an open encounter: 1-4, the option shown on screen.
    else if (key >= '1' && key <= '4') queue.push({ type: ACTION_CHOOSE, key });
    else if (key === 'n' || key === 'N') queue.push({ type: ACTION_CONFIRM, fresh: true });
  }

  function onClick() {
    target.focus();
  }

  return {
    /** Start listening. The game calls this once, when it boots. */
    attach() {
      if (attached) return;
      attached = true;
      window.addEventListener('keydown', onKeyDown);
      target.addEventListener('click', onClick);
      if (target.tabIndex < 0) target.tabIndex = 0;
      target.focus();
    },
    /** Take the queued actions, oldest first, and empty the queue. */
    take() {
      return queue.splice(0, queue.length);
    },
  };
}
