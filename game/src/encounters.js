// encounters.js — what happens when something on the mountain wants words
// with the adventurer. An encounter is the game's tactical heart: an
// ordinary wolf or crag cat is never just a bump to walk through, it is a
// choice between health, gear and time, and the choice changes how the run
// ends. The beast and the shrine are the quest's own encounters.
//
// An encounter is a plain object: a title, the lines that set the scene, and
// options. Each option names its key, its label, the stakes in plain words,
// and an `apply` that carries it out against the state. The keyboard UI in
// main.js and the autopilot in shots.js both choose through this one file,
// so a staged screenshot and a real game resolve the same way.
import { MONSTERS, PLAYER } from './config.js';
import { completeQuest, killPlayer, regionAt, say } from './world.js';

/** Hurt the adventurer; death ends the run with its cause. */
function hurtPlayer(state, amount, cause) {
  state.player.hp -= amount;
  if (state.player.hp <= 0) killPlayer(state, cause);
}

/** Roll damage inside a monster's range, with the seeded dice. */
function damage(state, monster) {
  const [low, high] = MONSTERS[monster.kind].damage;
  return low + Math.floor(state.rng.next() * (high - low + 1));
}

/**
 * Shove a monster away from the player, up to `cells` steps on open ground,
 * and give it a cooldown so it does not start another encounter at once.
 * A fled monster is gone from the fight, not from the mountain.
 */
function driveOff(state, monster, cells) {
  const dx = Math.sign(monster.x - state.player.x);
  const dy = Math.sign(monster.y - state.player.y);
  for (let step = 0; step < cells; step += 1) {
    const nx = monster.x + dx;
    const ny = monster.y + dy;
    if (nx < 0 || ny < 0 || nx >= 60 || ny >= 30) break;
    const tile = state.grid[ny][nx];
    if (tile === '#' || tile === 'T' || tile === 'O' || tile === '^' || tile === 'X') break;
    monster.x = nx;
    monster.y = ny;
  }
  monster.cooldown = 3;
}

/** A monster leaves the pass for good: fled, not slain. */
function fled(state, monster) {
  if (!monster.alive) return;
  monster.alive = false;
  monster.fled = true;
}

/** A monster is slain: it counts toward the run's tally. */
function slain(state, monster) {
  if (!monster.alive) return;
  monster.alive = false;
  state.stats.kills += 1;
}

/** One option of an encounter: its key, label, stakes, and what it does. */
function option(key, label, detail, apply) {
  return { key, label, detail, apply };
}

// ---- the wolf: the ordinary encounter of the lower pass ------------------

function wolfEncounter(state, monster) {
  return {
    kind: 'wolf',
    target: monster,
    title: 'WOLF PACK — an ordinary encounter',
    intro: [
      'A wolf circles out of the pines, ears flat, eyes on your pack.',
      'It is hungry, not brave. What you spend here — blood, food, or time —',
      'is yours to choose, and the mountain will remember the price.',
    ],
    options: [
      option('1', 'Fight with your torch', 'Torch: the wolf takes 4-7, you take 2-4.', (s) => {
        const hit = 4 + Math.floor(s.rng.next() * 4);
        monster.hp -= hit;
        const lines = [`You drive the torch at the wolf. It takes ${hit}.`];
        if (monster.hp <= 0) {
          slain(s, monster);
          lines.push('The wolf falls. The pack will not follow you today.');
          return lines;
        }
        const bite = damage(s, monster);
        hurtPlayer(s, bite, 'a wolf of the Pine Steps');
        lines.push(`It snaps back and bites you. (-${bite} HP)`);
        driveOff(s, monster, 2);
        return lines;
      }),
      option('2', 'Throw a ration', 'Costs 1 ration. The wolf eats and leaves.', (s) => {
        if (s.gear.rations <= 0) return ['You have no ration to throw. The wolf waits.'];
        s.gear.rations -= 1;
        fled(s, monster);
        return ['You toss a ration into the snow. The wolf takes it and is gone. (-1 ration)'];
      }),
      option('3', 'Climb the ledge', 'With ROPE: safe. Without it: a fall may cost 2 HP.', (s) => {
        if (s.gear.rope) {
          driveOff(s, monster, 2);
          return ['You go up the rope, quick and quiet. The wolf loses your scent.'];
        }
        if (s.rng.chance(0.5)) {
          hurtPlayer(s, 2, 'a fall from the ledge');
          driveOff(s, monster, 2);
          return ['No rope — you slip halfway up and land hard. (-2 HP) The wolf loses you anyway.'];
        }
        const bite = damage(s, monster);
        hurtPlayer(s, bite, 'a wolf of the Pine Steps');
        return [`No rope — you cannot get up the rock, and the wolf bites as you drop back. (-${bite} HP)`];
      }),
      option('4', 'Back away slowly', 'Costs 2 turns. The wolf may bite (30%).', (s) => {
        s.player.turns += 2;
        monster.cooldown = 2;
        if (s.rng.chance(0.3)) {
          const bite = damage(s, monster);
          hurtPlayer(s, bite, 'a wolf of the Pine Steps');
          return [`You back away — too slow. It nips your leg. (-${bite} HP, +2 turns)`];
        }
        return ['You back away, eyes down, and the wolf lets you go. (+2 turns)'];
      }),
    ],
  };
}

// ---- the crag cat: the ordinary encounter of the high pass ---------------

function catEncounter(state, monster) {
  return {
    kind: 'cat',
    target: monster,
    title: 'CRAG CAT — an ordinary encounter',
    intro: [
      'A crag cat unfolds from the rocks above you, tail low, patient.',
      'It has the high ground and all the time in the world. You do not.',
    ],
    options: [
      option('1', 'Stand your ground', 'The cat strikes for 3-5; it flees 6 times in 10.', (s) => {
        const scratch = damage(s, monster);
        hurtPlayer(s, scratch, 'a crag cat of the high pass');
        const lines = [`The cat rakes across your arm. (-${scratch} HP)`];
        if (s.rng.chance(0.6)) {
          fled(s, monster);
          lines.push('You do not flinch. The cat decides you are not prey, and melts away.');
        } else {
          monster.cooldown = 2;
          lines.push('It stays, crouched, waiting for you to run.');
        }
        return lines;
      }),
      option('2', 'Offer a ration', 'Costs 1 ration. The cat eats and leaves.', (s) => {
        if (s.gear.rations <= 0) return ['You have no ration to offer. The cat waits.'];
        s.gear.rations -= 1;
        fled(s, monster);
        return ['You set a ration on a flat stone. The cat takes it and is gone. (-1 ration)'];
      }),
      option('3', 'Glare with the lantern', 'With LANTERN: the cat flees, free. Without it: nothing to glare with.', (s) => {
        if (s.gear.lantern) {
          fled(s, monster);
          return ['You lift the lantern high. The light fills the cat’s eyes — it is gone before the glare fades.'];
        }
        return ['You have no lantern. Your glare is only a glare, and the cat is unimpressed.'];
      }),
      option('4', 'Retreat slowly', 'Costs 2 turns. The cat may scratch (25%).', (s) => {
        s.player.turns += 2;
        monster.cooldown = 2;
        if (s.rng.chance(0.25)) {
          const scratch = damage(s, monster);
          hurtPlayer(s, scratch, 'a crag cat of the high pass');
          return [`You retreat — the cat follows you a little way, claws out. (-${scratch} HP, +2 turns)`];
        }
        return ['You retreat, slow and low, and the cat lets the mountain keep you. (+2 turns)'];
      }),
    ],
  };
}

// ---- the beast: the quest, in its den ------------------------------------

function beastEncounter(state, monster) {
  return {
    kind: 'beast',
    target: monster,
    title: 'THE BEAST — the quest',
    intro: [
      'The beast fills its den: old, scarred, and done with being feared.',
      'Drive it out, and the pass is yours again. How you do it is the run.',
    ],
    options: [
      option('1', 'Drive it out with torch and horn', 'Needs the HORN. The beast leaves, unharmed and unharming.', (s) => {
        if (!s.gear.horn) return ['You have no horn. The beast watches you reach for nothing.'];
        fled(s, monster);
        completeQuest(s);
        return ['You sound the horn and lift the torch. The beast turns from the den, down the mountain, and does not look back. Quest done.'];
      }),
      option('2', 'Fight the beast', 'The beast takes 5-8, you take 4-7. Repeat visits wear it down.', (s) => {
        const hit = 5 + Math.floor(s.rng.next() * 4);
        monster.hp -= hit;
        const lines = [`You strike. The beast takes ${hit}.`];
        if (monster.hp <= 0) {
          slain(s, monster);
          completeQuest(s);
          lines.push('The beast falls. The den is quiet, and the pass is yours. Quest done.');
          return lines;
        }
        const maul = damage(s, monster);
        hurtPlayer(s, maul, 'the beast of the Summit');
        lines.push(`It mauls you in return. (-${maul} HP) It is still standing.`);
        monster.cooldown = 2;
        return lines;
      }),
      option('3', 'Lure it down with rations', 'Needs 2 rations. The beast follows the food away.', (s) => {
        if (s.gear.rations < 2) return ['You need 2 rations to lay a trail the beast will follow. You do not have them.'];
        s.gear.rations -= 2;
        fled(s, monster);
        completeQuest(s);
        return ['You lay a trail of rations down the slope. The beast follows the food away from its den. Quest done. (-2 rations)'];
      }),
      option('4', 'Retreat from the den', 'Back off. The beast stays, and the quest waits.', (s) => {
        monster.cooldown = 2;
        return ['You back out of the den. The beast settles. The quest waits for a better plan.'];
      }),
    ],
  };
}

// ---- the shrine: the curse quest's own encounter --------------------------

function shrineEncounter(state) {
  return {
    kind: 'shrine',
    target: null,
    title: 'THE OLD SHRINE — the quest',
    intro: [
      'The shrine is older than the trail. Words are cut into its stone,',
      'and the curse sits on them like frost. Break the words, break the curse.',
    ],
    options: [
      option('1', 'Speak the breaking words', 'With LANTERN: the curse breaks. Without it: you misread, -3 HP.', (s) => {
        if (s.gear.lantern) {
          completeQuest(s);
          return ['By lantern-light you read the words true, and speak them. The frost lifts off the stone. Quest done.'];
        }
        hurtPlayer(s, 3, 'the curse of the old shrine');
        return ['In the dark you misread the cutting. The curse bites back. (-3 HP)'];
      }),
      option('2', 'Smash the shrine', 'The stone bites back: -4 HP. The curse breaks.', (s) => {
        hurtPlayer(s, 4, 'the shattered shrine');
        completeQuest(s);
        return ['You bring your whole weight down on the stone. It breaks — and takes its price. (-4 HP) Quest done.'];
      }),
      option('3', 'Leave it be', 'Walk away. The curse waits, and so does the quest.', () => ['You leave the shrine standing. The curse waits.']),
    ],
  };
}

/**
 * Build the encounter for what the adventurer has just met: a monster, or
 * the old shrine. The caller shows it; the player (or the autopilot) picks
 * one option by its key.
 */
export function buildEncounter(state, monster, shrine) {
  state.stats.encounters += 1;
  if (shrine) return shrineEncounter(state);
  if (!monster) return null;
  if (monster.kind === 'wolf') return wolfEncounter(state, monster);
  if (monster.kind === 'cat') return catEncounter(state, monster);
  return beastEncounter(state, monster);
}

/**
 * Carry out one option of an encounter. The lines it returns are the run's
 * record of the choice; the state already holds what it cost. Returns
 * 'continue', 'died' or 'won' (the quest's completion can also end a run
 * only by the walk home, never here).
 */
export function resolveEncounter(state, encounter, key) {
  const chosen = encounter.options.find((entry) => entry.key === key);
  if (!chosen) return { status: 'continue', lines: ['No such choice. The mountain waits.'] };
  const lines = chosen.apply(state, encounter.target);
  for (const line of lines) say(state, line);
  if (state.player.hp <= 0) return { status: 'died', lines };
  return { status: 'continue', lines };
}

/** The autopilot's policy: the best available option for the situation. */
export function autopilotChoice(state, encounter) {
  const player = state.player;
  if (encounter.kind === 'beast') {
    if (state.gear.horn) return '1';
    if (state.gear.rations >= 2 && player.hp > 10) return '3';
    return player.hp > 12 ? '2' : '4';
  }
  if (encounter.kind === 'shrine') {
    if (state.gear.lantern) return '1';
    return player.hp > 8 ? '2' : '3';
  }
  if (encounter.kind === 'wolf') {
    if (player.hp > 10) return '1';
    if (state.gear.rations > 0) return '2';
    if (state.gear.rope) return '3';
    return '4';
  }
  // Crag cat.
  if (state.gear.lantern) return '3';
  if (player.hp > 12) return '1';
  if (state.gear.rations > 0) return '2';
  return '4';
}
