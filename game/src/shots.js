// shots.js — the screenshot scenes behind ?shot=cover|encounter|return|end.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot that walks the seeded mountain the way a careful player
// would: read the cairn, take the gear, cross the ice, settle the quest,
// and come home. Nothing is posed by hand: the frame is what a short game
// really looks like, and the same seed always gives the same frame.
//
// The autopilot walks a breadth-first path to its goal, answers every
// encounter with the policy in encounters.js, and eats a ration when it is
// hurt. It stops when the scene is set: mid-pass for the cover, face to
// face with a wolf for the encounter, on the changed way home for the
// return, and at the trailhead with the quest done for the end.
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { autopilotChoice, buildEncounter, resolveEncounter } from './encounters.js';
import { eatRation, isOver, itemAt, monsterAt, movePlayer, regionAt, say, stepMonsters, tileAt, walkable } from './world.js';

const MAX_STEPS = 900;

/** A breadth-first path from the player to a cell, as [dx, dy] steps. */
function bfsPath(state, tx, ty) {
  const start = state.player;
  if (start.x === tx && start.y === ty) return [];
  const queue = [{ x: start.x, y: start.y, path: [] }];
  const seen = new Set([`${start.x},${start.y}`]);
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const [dx, dy] of directions) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!walkable(state, nx, ny)) continue;
      // A monster standing on a cell does not close the way: stepping up to
      // one starts an encounter, and the encounter is how the way opens.
      // Treating the cell as a wall instead would strand the autopilot
      // whenever a wolf camps on a door, which is exactly what wolves do.
      const path = [...current.path, [dx, dy]];
      if (nx === tx && ny === ty) return path;
      queue.push({ x: nx, y: ny, path });
    }
  }
  return null;
}

/** Answer an encounter the way the autopilot would, and say what happened. */
function answerEncounter(state, monster, shrine) {
  const encounter = buildEncounter(state, monster ?? null, shrine ?? false);
  if (!encounter) return null;
  resolveEncounter(state, encounter, autopilotChoice(state, encounter));
  return encounter;
}

/**
 * Walk toward `target` until it is reached, an encounter the caller wants
 * to keep opens, the run ends, or the step budget runs out. Returns the
 * encounter that opened, when one did and `stopOnEncounter` asked to keep it.
 */
function drive(state, target, stopOnEncounter) {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    if (isOver(state)) return null;
    if (state.player.x === target.x && state.player.y === target.y) return null;
    const path = bfsPath(state, target.x, target.y);
    if (!path || path.length === 0) return null;
    const [dx, dy] = path[0];
    const result = movePlayer(state, dx, dy);
    for (const line of result.lines) say(state, line);
    if (result.event === 'encounter') {
      const encounter = answerEncounter(state, result.monster ?? null, result.shrine ?? false);
      if (stopOnEncounter && encounter) return encounter;
      if (isOver(state)) return null;
      continue;
    }
    if (result.event === 'won' || result.event === 'died') return null;
    if (result.event === 'blocked') continue;
    // A real step: the monsters answer, and a hurt adventurer eats.
    const met = stepMonsters(state);
    if (met) {
      const encounter = answerEncounter(state, met, false);
      if (stopOnEncounter && encounter) return encounter;
      if (isOver(state)) return null;
    }
    if (state.player.hp <= 8 && state.gear.rations > 0) eatRation(state);
  }
  return null;
}

/** The cell of an untaken item of a kind, or null when it is already taken. */
function itemCell(state, kind) {
  const found = state.items.find((item) => item.kind === kind && !item.taken);
  return found ? { x: found.x, y: found.y } : null;
}

/** Walk the whole preparation: the cairn, the rope, the crampons, the lantern. */
function prepare(state) {
  drive(state, { x: state.start.x + 2, y: state.start.y - 1 });
  for (const kind of ['rope', 'crampons', 'lantern']) {
    const cell = itemCell(state, kind);
    if (cell) drive(state, cell);
  }
  if (state.quest.type === 'beast') {
    const horn = itemCell(state, 'horn');
    if (horn) drive(state, horn);
  }
}

/** The nearest living wolf, or null when the pass holds none. */
function nearestWolf(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const monster of state.monsters) {
    if (!monster.alive || monster.kind !== 'wolf') continue;
    const distance = Math.abs(monster.x - state.player.x) + Math.abs(monster.y - state.player.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = monster;
    }
  }
  return best;
}

/** Settle the quest, whatever it is: reach its target and answer it. */
function settleQuest(state) {
  if (state.quest.type === 'beast') {
    const beast = state.monsters.find((monster) => monster.alive && monster.kind === 'beast');
    if (beast) drive(state, { x: beast.x, y: beast.y });
    return;
  }
  drive(state, state.questTarget);
  // A shrine answers only when it is met face to face: step onto it again
  // if the first meeting was left standing.
  if (state.quest.type === 'curse' && !state.quest.done) {
    const target = state.questTarget;
    if (!(state.player.x === target.x && state.player.y === target.y)) {
      drive(state, target);
    }
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it, and
 * the encounter to draw when the scene is one. Any other name is the cover.
 */
export function stageShot(name, state) {
  if (name === 'encounter') {
    prepare(state);
    const wolf = nearestWolf(state);
    if (wolf) {
      const encounter = drive(state, { x: wolf.x, y: wolf.y }, true);
      if (encounter) return { screen: SCREEN_PLAY, encounter };
    }
    // No wolf left standing: fall back to the cover scene.
    return { screen: SCREEN_PLAY, encounter: null };
  }
  if (name === 'return' || name === 'end') {
    prepare(state);
    settleQuest(state);
    if (name === 'end') {
      drive(state, state.start);
      // The end screen is only honest when the run really ended; otherwise
      // show the play screen as it stands.
      return { screen: isOver(state) ? SCREEN_OVER : SCREEN_PLAY, encounter: null };
    }
    // The way home, stopped where the avalanche shows: beside the rubble
    // that seals the door from 7 to 8, on the region 8 side, so the changed
    // pass is on screen — the red rubble, the storm, and the banner together.
    if (state.changed && state.doors['7-8']) {
      const door = state.doors['7-8'];
      drive(state, { x: door.x2 + 1, y: door.y });
      return { screen: SCREEN_PLAY, encounter: null };
    }
    // The quest was not settled: walk a little way home instead.
    let steps = 0;
    while (!isOver(state) && steps < 60) {
      const region = regionAt(state.player.x, state.player.y);
      if (state.quest.done && region <= 8 && state.player.y < 12) break;
      const path = bfsPath(state, state.start.x, state.start.y);
      if (!path || path.length === 0) break;
      const [dx, dy] = path[0];
      const result = movePlayer(state, dx, dy);
      for (const line of result.lines) say(state, line);
      if (result.event === 'encounter') {
        answerEncounter(state, result.monster ?? null, result.shrine ?? false);
        if (isOver(state)) break;
        continue;
      }
      if (result.event === 'won' || result.event === 'died') break;
      if (result.event === 'moved') {
        const met = stepMonsters(state);
        if (met) answerEncounter(state, met, false);
        if (state.player.hp <= 8 && state.gear.rations > 0) eatRation(state);
      }
      steps += 1;
    }
    return { screen: SCREEN_PLAY, encounter: null };
  }
  // Cover: mid-pass, gear in hand, clue read, the ice field ahead.
  prepare(state);
  drive(state, { x: 30, y: 14 });
  return { screen: SCREEN_PLAY, encounter: null };
}
