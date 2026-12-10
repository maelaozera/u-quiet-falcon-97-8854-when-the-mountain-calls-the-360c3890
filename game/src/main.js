// main.js — boot and the one loop: input is read every animation frame, one
// queued action is one turn, and the renderer paints what is there. The game
// moves between three screens — title, play and over — with an encounter
// panel laid over play while a choice is open.
//
// ?seed=N fixes the mountain. ?shot=cover|encounter|return|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { PLAYER } from './config.js';
import { createRandom } from './random.js';
import { buildEncounter, resolveEncounter } from './encounters.js';
import { createInput, ACTION_CHOOSE, ACTION_CONFIRM, ACTION_EAT, ACTION_MOVE, ACTION_WAIT } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, eatRation, isOver, movePlayer, say, stepMonsters, waitTurn } from './world.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

let state = createWorld(seed);
let screen = SCREEN_TITLE;
let encounter = null;

function announce(message) {
  status.textContent = message;
}

/** Open an encounter panel over play, and announce it. */
function openEncounter(monster, shrine) {
  encounter = buildEncounter(state, monster ?? null, shrine ?? false);
  if (encounter) announce(`${encounter.title}. Choose 1 to 4.`);
  return encounter;
}

/** The run is over: show its outcome on the over screen. */
function endRun() {
  encounter = null;
  screen = SCREEN_OVER;
  if (state.outcome) announce(`${state.outcome.title}. ${state.outcome.text}`);
}

/** Start a fresh run on the same seed, or a new mountain when asked. */
function startGame(fresh) {
  const nextSeed = fresh ? Math.floor(Math.random() * 4294967296) : seed;
  state = createWorld(nextSeed);
  encounter = null;
  screen = SCREEN_PLAY;
  say(state, `Seed ${nextSeed}. ${state.quest.title} — ${state.quest.goal}`);
  announce(`Playing. ${state.quest.title}. Find the waymark cairn.`);
}

/** One player action, one turn: move, wait, eat, or answer an encounter. */
function act(action) {
  if (screen === SCREEN_OVER) return;
  if (encounter) {
    if (action.type !== ACTION_CHOOSE) return;
    const result = resolveEncounter(state, encounter, action.key);
    encounter = null;
    if (isOver(state)) endRun();
    return;
  }
  if (action.type === ACTION_MOVE) {
    const result = movePlayer(state, action.dx, action.dy);
    for (const line of result.lines) say(state, line);
    if (result.event === 'encounter') {
      openEncounter(result.monster ?? null, result.shrine ?? false);
      return;
    }
    if (result.event === 'won' || result.event === 'died') {
      endRun();
      return;
    }
    if (result.event === 'moved') {
      const met = stepMonsters(state);
      if (met) openEncounter(met, false);
    }
    if (isOver(state)) endRun();
    return;
  }
  if (action.type === ACTION_WAIT) {
    const met = waitTurn(state);
    if (met) openEncounter(met, false);
    if (isOver(state)) endRun();
    return;
  }
  if (action.type === ACTION_EAT) {
    eatRation(state);
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  screen = scene.screen;
  encounter = scene.encounter ?? null;
  // Paint now, and keep painting: a resize clears the canvas bitmap, and a
  // headless screenshot may come after one. The scene is static, so
  // repainting the same frame costs nothing, and the shot is always ready.
  renderer.draw(state, screen, encounter);
  window.__shotReady = true;
  function paint() {
    requestAnimationFrame(paint);
    renderer.draw(state, screen, encounter);
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  input.attach();
  say(state, `Seed ${seed}. ${state.quest.title} — ${state.quest.goal}`);
  announce('When the Mountain Calls. Press Enter to climb.');

  function frame() {
    requestAnimationFrame(frame);
    for (const action of input.take()) {
      if (action.type === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE) startGame(false);
        else if (screen === SCREEN_OVER) startGame(action.fresh === true);
        continue;
      }
      if (screen === SCREEN_PLAY) act(action);
    }
    renderer.draw(state, screen, encounter);
  }

  // Leaving the tab is not a turn: nothing moves while it is hidden, and
  // the game simply waits for the player to come back.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) announce('The mountain waits.');
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
