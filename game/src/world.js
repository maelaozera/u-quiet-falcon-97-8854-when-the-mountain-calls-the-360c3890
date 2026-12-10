// world.js — the mountain itself: it builds the seeded pass of nine
// connected regions, and it holds every rule of moving through it. It knows
// nothing about keys or pixels; main.js and render.js ask it what is where.
//
// The pass is a 3 by 3 grid of regions. Region 1 is the trailhead, region 9
// the summit, and the trail winds 1-2-3-4-5-6-7-8-9, with two extra doors so
// a careful player can loop around trouble. Gear gates the way: the ice of
// region 5 takes crampons, the cliff door from 6 to 7 takes a rope, and the
// dark pocket of region 6 takes a lantern to cross safely.
import { CHAIN, CLIFF_DOOR, COLS, EXTRA_DOORS, GEAR, MONSTERS, PLAYER, QUESTS, REGIONS, REGION_H, REGION_W, ROWS, TILE, clueText } from './config.js';
import { createRandom } from './random.js';

/** The rectangle of a region, in map cells, walls included. */
export function regionRect(region) {
  return {
    x: region.rx * REGION_W,
    y: region.ry * REGION_H,
    w: REGION_W,
    h: REGION_H,
  };
}

/** Which region a cell belongs to, 1 to 9. */
export function regionAt(x, y) {
  const rx = Math.max(0, Math.min(2, Math.floor(x / REGION_W)));
  const ry = Math.max(0, Math.min(2, Math.floor(y / REGION_H)));
  const found = REGIONS.find((region) => region.rx === rx && region.ry === ry);
  return found ? found.id : 1;
}

/** A fresh, empty map: solid rock, to be carved. */
function blankGrid() {
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) grid.push(new Array(COLS).fill(TILE.WALL));
  return grid;
}

/** Carve a region's interior floor, leaving its walls standing. */
function carveRegion(grid, region) {
  const rect = regionRect(region);
  for (let y = rect.y + 1; y < rect.y + rect.h - 1; y += 1) {
    for (let x = rect.x + 1; x < rect.x + rect.w - 1; x += 1) {
      grid[y][x] = TILE.FLOOR;
    }
  }
}

/**
 * Cut a door between two neighbouring regions: one cell out of each shared
 * wall, on the same line, so the two floors join. `cliff` cuts a cliff gap
 * instead of open trail: it needs a rope to cross.
 */
function cutDoor(grid, first, second, rng, cliff) {
  const a = regionRect(first);
  const b = regionRect(second);
  const tile = cliff ? TILE.CLIFF : TILE.FLOOR;
  if (a.y === b.y) {
    // Side by side: the shared wall is vertical.
    const wallX = Math.max(a.x, b.x) - 1;
    const y = a.y + 1 + rng.int(1, REGION_H - 3);
    grid[y][wallX] = tile;
    grid[y][wallX + 1] = tile;
    return { x: wallX, y, x2: wallX + 1, y2: y };
  }
  // One above the other: the shared wall is horizontal.
  const wallY = Math.max(a.y, b.y) - 1;
  const x = a.x + 1 + rng.int(1, REGION_W - 3);
  grid[wallY][x] = tile;
  grid[wallY + 1][x] = tile;
  return { x, y: wallY, x2: x, y2: wallY + 1 };
}

/** Scatter `count` tiles of `tile` on open floor inside `region`. */
function scatter(grid, region, tile, count, rng) {
  const rect = regionRect(region);
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard += 1;
    const x = rect.x + 1 + rng.int(0, REGION_W - 3);
    const y = rect.y + 1 + rng.int(0, REGION_H - 3);
    if (grid[y][x] === TILE.FLOOR) {
      grid[y][x] = tile;
      placed += 1;
    }
  }
}

/** A random open floor cell inside a region, or null when none is free. */
function freeCell(grid, region, rng) {
  const rect = regionRect(region);
  for (let guard = 0; guard < 200; guard += 1) {
    const x = rect.x + 1 + rng.int(0, REGION_W - 3);
    const y = rect.y + 1 + rng.int(0, REGION_H - 3);
    if (grid[y][x] === TILE.FLOOR) return { x, y };
  }
  return null;
}

function regionById(id) {
  return REGIONS.find((region) => region.id === id);
}

/**
 * The two mouth cells of a door: the cells just inside each region that a
 * door opens onto. A door is only a door when its mouths are open ground:
 * a peak or a boulder scattered onto a mouth seals the regions behind it,
 * so the generator clears them after scattering. A mouth that is a cliff
 * gap, ice or snow is left alone — those are the pass's own gates, and the
 * gear opens them.
 */
function clearDoorMouths(grid, doors) {
  const seen = new Set();
  for (const door of Object.values(doors)) {
    const key = `${door.x},${door.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const horizontal = door.y === door.y2;
    const mouths = horizontal
      ? [{ x: door.x - 1, y: door.y }, { x: door.x2 + 1, y: door.y }]
      : [{ x: door.x, y: door.y - 1 }, { x: door.x, y: door.y2 + 1 }];
    for (const mouth of mouths) {
      if (mouth.x < 0 || mouth.y < 0 || mouth.x >= COLS || mouth.y >= ROWS) continue;
      const tile = grid[mouth.y][mouth.x];
      if (tile === TILE.PINE || tile === TILE.BOULDER || tile === TILE.PEAK) {
        grid[mouth.y][mouth.x] = TILE.FLOOR;
      }
    }
  }
}

/**
 * Build a whole run from a seed: the map, the quest, the clue, the gear, the
 * monsters and the adventurer. The same seed always builds the same mountain,
 * because every choice below comes from the one seeded generator.
 */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const grid = blankGrid();
  for (const region of REGIONS) carveRegion(grid, region);

  // The doors of the winding trail, then the two loop doors.
  const doors = {};
  for (let index = 0; index < CHAIN.length - 1; index += 1) {
    const first = regionById(CHAIN[index]);
    const second = regionById(CHAIN[index + 1]);
    const cliff = (first.id === CLIFF_DOOR[0] && second.id === CLIFF_DOOR[1]) ||
      (first.id === CLIFF_DOOR[1] && second.id === CLIFF_DOOR[0]);
    const door = cutDoor(grid, first, second, rng, cliff);
    doors[`${first.id}-${second.id}`] = door;
    doors[`${second.id}-${first.id}`] = door;
  }
  for (const [firstId, secondId] of EXTRA_DOORS) {
    const door = cutDoor(grid, regionById(firstId), regionById(secondId), rng, false);
    doors[`${firstId}-${secondId}`] = door;
    doors[`${secondId}-${firstId}`] = door;
  }

  // Each region's own ground. The ice band crosses region 5 from wall to
  // wall: without crampons there is no way through it.
  scatter(grid, regionById(2), TILE.PINE, 7, rng);
  scatter(grid, regionById(2), TILE.BOULDER, 3, rng);
  scatter(grid, regionById(3), TILE.SCREE, 22, rng);
  scatter(grid, regionById(3), TILE.BOULDER, 4, rng);
  scatter(grid, regionById(4), TILE.PEAK, 6, rng);
  scatter(grid, regionById(4), TILE.SNOW, 6, rng);
  const ice = regionRect(regionById(5));
  for (let y = ice.y + 2; y <= ice.y + 4; y += 1) {
    for (let x = ice.x + 1; x < ice.x + ice.w - 1; x += 1) {
      if (grid[y][x] === TILE.FLOOR) grid[y][x] = TILE.ICE;
    }
  }
  scatter(grid, regionById(5), TILE.SNOW, 8, rng);
  scatter(grid, regionById(6), TILE.BOULDER, 4, rng);
  scatter(grid, regionById(7), TILE.PEAK, 5, rng);
  scatter(grid, regionById(8), TILE.SCREE, 14, rng);
  scatter(grid, regionById(8), TILE.SNOW, 6, rng);
  scatter(grid, regionById(9), TILE.PEAK, 8, rng);
  scatter(grid, regionById(9), TILE.SNOW, 8, rng);
  // No door may be sealed by the scattering above: clear every mouth.
  clearDoorMouths(grid, doors);

  // The dark pocket of region 6: a hollow the light never reaches. Its tiles
  // stay floor, but the state remembers them as dark: without a lantern the
  // eye cannot use them and the feet stumble in them.
  const dark = new Set();
  const pocket = regionRect(regionById(6));
  for (let y = pocket.y + 2; y <= pocket.y + 5; y += 1) {
    for (let x = pocket.x + 10; x <= pocket.x + 15; x += 1) {
      if (grid[y][x] === TILE.FLOOR) dark.add(`${x},${y}`);
    }
  }

  // The quest: the seed picks exactly one of relic, curse or beast.
  const questKind = ['relic', 'curse', 'beast'][Number(seed) % 3];
  const quest = { ...QUESTS[questKind], done: false };
  const summit = regionById(9);
  const summitCell = freeCell(grid, summit, rng) ?? { x: regionRect(summit).x + 9, y: regionRect(summit).y + 4 };
  if (questKind === 'relic') grid[summitCell.y][summitCell.x] = TILE.RELIC;
  if (questKind === 'curse') grid[summitCell.y][summitCell.x] = TILE.SHRINE;

  // The trailhead, where the run starts and must end, and the cairn beside
  // it that holds the run's true clue.
  const startRegion = regionById(1);
  const startRect = regionRect(startRegion);
  const start = { x: startRect.x + 2, y: startRect.y + startRect.h - 2 };
  grid[start.y][start.x] = TILE.TRAILHEAD;
  const cairn = { x: start.x + 2, y: start.y - 1 };
  if (grid[cairn.y][cairn.x] === TILE.FLOOR) grid[cairn.y][cairn.x] = TILE.CAIRN;

  // Gear, each where the trail can reach it without other gear: the rope in
  // the lower pass, the crampons before the ice, the lantern before the
  // dark, the horn — for a beast run — hidden in the dark pocket itself.
  const items = [];
  function placeItem(kind, regionId, fallbackId) {
    const cell = freeCell(grid, regionById(regionId), rng) ?? freeCell(grid, regionById(fallbackId), rng);
    if (cell) items.push({ x: cell.x, y: cell.y, kind, taken: false });
    return cell;
  }
  placeItem('rope', rng.pick([2, 3]), 2);
  placeItem('crampons', rng.pick([3, 4]), 3);
  placeItem('lantern', rng.pick([2, 4]), 2);
  if (questKind === 'beast') {
    const darkCells = [...dark];
    if (darkCells.length > 0) {
      const hornCell = darkCells[rng.int(0, darkCells.length - 1)].split(',').map(Number);
      items.push({ x: hornCell[0], y: hornCell[1], kind: 'horn', taken: false });
    } else {
      placeItem('horn', 6, 5);
    }
  }
  for (const regionId of [1, 3, 5, 7, 8]) placeItem('ration', regionId, 1);

  // Monsters: wolves low, crag cats high, and the beast alone on the summit.
  const monsters = [];
  function placeMonster(kind, regionId) {
    const cell = freeCell(grid, regionById(regionId), rng);
    if (!cell) return;
    const def = MONSTERS[kind];
    monsters.push({ x: cell.x, y: cell.y, kind, hp: def.hp, alive: true, cooldown: 0, glyph: def.glyph, name: def.name });
  }
  placeMonster('wolf', 2);
  placeMonster('wolf', 3);
  placeMonster('wolf', 3);
  placeMonster('wolf', 4);
  placeMonster('cat', 5);
  placeMonster('cat', 6);
  placeMonster('cat', 7);
  if (questKind === 'beast') {
    const den = freeCell(grid, summit, rng) ?? { x: summitCell.x, y: summitCell.y + 1 };
    const def = MONSTERS.beast;
    monsters.push({ x: den.x, y: den.y, kind: 'beast', hp: def.hp, alive: true, cooldown: 0, glyph: def.glyph, name: def.name });
  }

  const gear = {};
  for (const entry of GEAR) gear[entry.key] = entry.startsWith ? (entry.key === 'rations' ? PLAYER.START_RATIONS : true) : false;

  return {
    seed,
    rng,
    grid,
    dark,
    doors,
    quest,
    questTarget: summitCell,
    clue: clueText(quest),
    clueRead: false,
    items,
    monsters,
    player: { x: start.x, y: start.y, hp: PLAYER.MAX_HP, maxHp: PLAYER.MAX_HP, turns: 0 },
    gear,
    start,
    changed: false,
    storm: false,
    outcome: null,
    log: [],
    stats: { kills: 0, encounters: 0, rationsEaten: 0, steps: 0 },
  };
}

/** The tile at a cell; rock outside the map. */
export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TILE.WALL;
  return state.grid[y][x];
}

/** Whether a cell is dark ground: the pocket of region 6. */
export function isDark(state, x, y) {
  return state.dark.has(`${x},${y}`);
}

/**
 * Whether the adventurer may step onto a cell with the gear they carry.
 * Ice takes crampons, the cliff gap takes a rope; everything solid stays
 * solid. Monsters are handled by the caller, not here.
 */
export function walkable(state, x, y) {
  const tile = tileAt(state, x, y);
  if (tile === TILE.WALL || tile === TILE.PINE || tile === TILE.BOULDER || tile === TILE.PEAK || tile === TILE.RUBBLE) return false;
  if (tile === TILE.ICE && !state.gear.crampons) return false;
  if (tile === TILE.CLIFF && !state.gear.rope) return false;
  return true;
}

/** A short reason a step is refused, for the log. */
export function blockedReason(state, x, y) {
  const tile = tileAt(state, x, y);
  if (tile === TILE.ICE) return 'Sheet ice. You need CRAMPONS to cross it.';
  if (tile === TILE.CLIFF) return 'A gap cut in the rock. You need ROPE to cross it.';
  if (tile === TILE.RUBBLE) return 'Avalanche rubble blocks the way.';
  return 'Rock blocks the way.';
}

/** Append a line to the run's log, keeping the last few. */
export function say(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

/** The monster standing on a cell, alive, or null. */
export function monsterAt(state, x, y) {
  return state.monsters.find((monster) => monster.alive && monster.x === x && monster.y === y) ?? null;
}

/** The item lying on a cell, untaken, or null. */
export function itemAt(state, x, y) {
  return state.items.find((item) => !item.taken && item.x === x && item.y === y) ?? null;
}

function gearLabel(kind) {
  if (kind === 'ration') return 'a ration';
  return { rope: 'a coil of ROPE', crampons: 'CRAMPONS', lantern: 'a LANTERN', horn: 'a HORN' }[kind] ?? kind;
}

/**
 * The quest is done: the relic is taken, the curse is broken, or the beast
 * is gone. The mountain answers at once — the pass changes behind the
 * adventurer, and the way home is not the way up.
 */
export function completeQuest(state) {
  if (state.quest.done) return;
  state.quest.done = true;
  state.changed = true;
  state.storm = true;
  // The avalanche: rubble seals both cells of the doors from 3 to 4 and
  // from 7 to 8, and a fresh crack opens a door from the Trailhead straight
  // to the Dark Cleft.
  for (const key of ['3-4', '7-8']) {
    const door = state.doors[key];
    if (door) {
      state.grid[door.y][door.x] = TILE.RUBBLE;
      state.grid[door.y2][door.x2] = TILE.RUBBLE;
    }
  }
  const crack = cutDoor(state.grid, regionById(1), regionById(6), state.rng, false);
  state.doors['1-6'] = crack;
  state.doors['6-1'] = crack;
  clearDoorMouths(state.grid, state.doors);
  // The storm drives two wolves down out of the high pass.
  for (const regionId of [2, 3]) {
    const cell = freeCell(state.grid, regionById(regionId), state.rng);
    if (cell) {
      const def = MONSTERS.wolf;
      state.monsters.push({ x: cell.x, y: cell.y, kind: 'wolf', hp: def.hp, alive: true, cooldown: 0, glyph: def.glyph, name: def.name });
    }
  }
  say(state, 'THE PASS HAS CHANGED — an avalanche seals the old trail, a crack opens a new one, and the storm drives wolves down.');
}

/**
 * Step the adventurer one cell. Returns what happened: 'moved', 'blocked',
 * 'encounter' (a monster is now beside them), 'died' or 'won', plus the
 * lines the step wrote. Picking up gear, reading the cairn, taking the relic
 * and stepping on the shrine all happen here, on the step that reaches them.
 */
export function movePlayer(state, dx, dy) {
  const player = state.player;
  const nx = player.x + dx;
  const ny = player.y + dy;
  const lines = [];
  if (!walkable(state, nx, ny)) {
    lines.push(blockedReason(state, nx, ny));
    return { event: 'blocked', lines };
  }
  const monster = monsterAt(state, nx, ny);
  if (monster) return { event: 'encounter', monster, lines };
  player.x = nx;
  player.y = ny;
  player.turns += 1;
  state.stats.steps += 1;
  if (tileAt(state, nx, ny) === TILE.SNOW) {
    player.turns += 1;
    lines.push('Deep snow. The step costs an extra turn.');
  }
  if (isDark(state, nx, ny) && !state.gear.lantern) {
    lines.push('Darkness. You cannot see your own feet.');
    if (state.rng.chance(0.25)) {
      player.hp -= 1;
      lines.push('You stumble on unseen stone. (-1 HP)');
    }
  }
  const item = itemAt(state, nx, ny);
  if (item) {
    item.taken = true;
    if (item.kind === 'ration') {
      state.gear.rations += 1;
      lines.push('You pocket a ration. (+1 ration)');
    } else {
      state.gear[item.kind] = true;
      lines.push(`You take ${gearLabel(item.kind)}.`);
    }
  }
  const tile = tileAt(state, nx, ny);
  if (tile === TILE.CAIRN && !state.clueRead) {
    state.clueRead = true;
    lines.push(`Waymark cairn — ${state.clue}`);
  }
  if (tile === TILE.RELIC && state.quest.type === 'relic') {
    state.grid[ny][nx] = TILE.FLOOR;
    lines.push('The Sunken Relic is in your pack. Now — down the mountain, before the weather turns.');
    completeQuest(state);
  }
  if (tile === TILE.SHRINE && state.quest.type === 'curse') {
    return { event: 'encounter', monster: null, shrine: true, lines };
  }
  if (player.hp <= 0) return { event: 'died', cause: 'the dark and the cold', lines };
  if (state.quest.done && nx === state.start.x && ny === state.start.y) {
    state.outcome = {
      kind: 'won',
      title: 'YOU CAME DOWN THE MOUNTAIN',
      text: `${state.quest.title} — done in ${player.turns} turns, ${state.stats.kills} foe(s) faced down. The mountain lets you go.`,
    };
    return { event: 'won', lines };
  }
  // A monster standing beside the new cell wants words — or blood.
  for (const other of state.monsters) {
    if (!other.alive || other.cooldown > 0) continue;
    if (Math.abs(other.x - nx) <= 1 && Math.abs(other.y - ny) <= 1) {
      return { event: 'encounter', monster: other, lines };
    }
  }
  return { event: 'moved', lines };
}

/**
 * The monsters take their step, after the adventurer's. A monster that can
 * see the adventurer closes in; one that cannot wanders. A monster that ends
 * its step beside the adventurer starts an encounter. Returns the monster
 * that wants an encounter, or null.
 */
export function stepMonsters(state) {
  const player = state.player;
  for (const monster of state.monsters) {
    if (!monster.alive) continue;
    if (monster.cooldown > 0) monster.cooldown -= 1;
    const def = MONSTERS[monster.kind];
    const distance = Math.abs(monster.x - player.x) + Math.abs(monster.y - player.y);
    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let move = null;
    if (distance <= def.sight) {
      // Close in, one cell, along the axis that shortens the distance most.
      const options = steps
        .map(([dx, dy]) => ({ dx, dy, after: Math.abs(monster.x + dx - player.x) + Math.abs(monster.y + dy - player.y) }))
        .filter((option) => option.after < distance)
        .sort((a, b) => a.after - b.after);
      for (const option of options) {
        const nx = monster.x + option.dx;
        const ny = monster.y + option.dy;
        if (walkable(state, nx, ny) && !monsterAt(state, nx, ny) && !(nx === player.x && ny === player.y)) {
          move = option;
          break;
        }
      }
    }
    if (!move && state.rng.chance(0.5)) {
      // Wander: a random step that stays on open ground.
      const [dx, dy] = steps[state.rng.int(0, 3)];
      const nx = monster.x + dx;
      const ny = monster.y + dy;
      if (walkable(state, nx, ny) && !monsterAt(state, nx, ny) && !(nx === player.x && ny === player.y)) {
        move = { dx, dy };
      }
    }
    if (move) {
      monster.x += move.dx;
      monster.y += move.dy;
    }
    if (monster.cooldown === 0 && Math.abs(monster.x - player.x) <= 1 && Math.abs(monster.y - player.y) <= 1) {
      return monster;
    }
  }
  return null;
}

/** Wait one turn in place: the monsters still move. */
export function waitTurn(state) {
  state.player.turns += 1;
  return stepMonsters(state);
}

/** Eat a ration: heals, costs one turn, and the monsters still move. */
export function eatRation(state) {
  const player = state.player;
  if (state.gear.rations <= 0) {
    say(state, 'No rations left.');
    return { event: 'blocked', lines: [] };
  }
  if (player.hp >= player.maxHp) {
    say(state, 'You are already hale. Save the ration.');
    return { event: 'blocked', lines: [] };
  }
  state.gear.rations -= 1;
  player.hp = Math.min(player.maxHp, player.hp + PLAYER.RATION_HEAL);
  state.stats.rationsEaten += 1;
  player.turns += 1;
  say(state, `You eat a ration. (+${PLAYER.RATION_HEAL} HP)`);
  return { event: 'moved', lines: [] };
}

/** End the run in death, with the cause written on the outcome. */
export function killPlayer(state, cause) {
  state.player.hp = 0;
  state.outcome = {
    kind: 'died',
    title: 'THE MOUNTAIN KEEPS YOU',
    text: `Slain by ${cause} in Region ${regionAt(state.player.x, state.player.y)}, turn ${state.player.turns}. ` +
      `${state.quest.done ? 'The quest was done — the way home was not.' : 'The quest is unfinished.'}`,
  };
}

/** Whether the run is over, won or lost. */
export function isOver(state) {
  return state.outcome !== null;
}
