// config.js — every fixed number and name of the game in one place.
// Nothing here changes while a run is going: the map's size, the nine regions
// and their names, the tiles, the monsters, the gear and the quest texts.
// The world generator reads this file; the renderer reads it too.

// The map is 60 columns by 30 rows of ASCII cells, cut into a 3 by 3 grid of
// regions. Each region is 20 columns wide and 10 rows high, walls included.
export const COLS = 60;
export const ROWS = 30;
export const REGION_W = 20;
export const REGION_H = 10;

// Tiles. A tile is one character on the map and one rule in world.js.
export const TILE = {
  WALL: '#', // rock wall: never walkable
  FLOOR: '.', // open trail
  SCREE: ',', // loose scree: open trail, rougher ground
  SNOW: '~', // deep snowdrift: open, but costs two turns to cross
  ICE: '=', // sheet ice: walkable only with crampons
  CLIFF: '>', // cliff gap: walkable only with a rope
  PINE: 'T', // pine: blocks the way, and the view
  BOULDER: 'O', // boulder: blocks the way
  PEAK: '^', // crag: blocks the way
  RUBBLE: 'X', // avalanche rubble: blocks the way, appears on the return
  SHRINE: 'S', // the old shrine (curse quest)
  RELIC: '*', // the relic (relic quest)
  CAIRN: '?', // a waymark cairn holding the run's true clue
  TRAILHEAD: '<', // where the run starts, and where it must end
};

// The nine regions, in the order the pass winds through them: the trailhead
// at the bottom left, the summit at the top right. Each region is one cell of
// the 3 by 3 grid; rx and ry are its grid coordinates.
export const REGIONS = [
  { id: 1, name: 'Trailhead', rx: 0, ry: 2, blurb: 'where the trail begins' },
  { id: 2, name: 'Pine Steps', rx: 1, ry: 2, blurb: 'pines crowd the trail' },
  { id: 3, name: 'Scree Slope', rx: 2, ry: 2, blurb: 'loose stone underfoot' },
  { id: 4, name: 'Raven Crag', rx: 2, ry: 1, blurb: 'ravens watch from above' },
  { id: 5, name: 'Ice Field', rx: 1, ry: 1, blurb: 'a sheet of blue ice' },
  { id: 6, name: 'Dark Cleft', rx: 0, ry: 1, blurb: 'light dies in the cleft' },
  { id: 7, name: 'The Cliff', rx: 0, ry: 0, blurb: 'a gap cut in the rock' },
  { id: 8, name: 'High Meadow', rx: 1, ry: 0, blurb: 'thin grass, thin air' },
  { id: 9, name: 'The Summit', rx: 2, ry: 0, blurb: 'the top of the world' },
];

// The pass winds 1-2-3-4-5-6-7-8-9. Two extra doors make loops a player can
// use to slip around trouble: 2 to 5, and 5 to 8.
export const CHAIN = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const EXTRA_DOORS = [[2, 5], [5, 8]];

// The cliff door, between regions 6 and 7, is a gap in the rock: it needs a
// rope. The ice door is not a door at all — region 5's middle is a band of
// sheet ice, and only crampons cross it.
export const CLIFF_DOOR = [6, 7];

// The player: health, starting rations, and how far the eye reaches in clear
// weather and in the storm that follows the quest.
export const PLAYER = {
  MAX_HP: 20,
  START_RATIONS: 2,
  RATION_HEAL: 6,
  SIGHT: 9,
  STORM_SIGHT: 5,
};

// Monsters. A wolf is the ordinary encounter of the lower pass; a crag cat
// hunts higher up; the beast is the quest, and only one ever appears.
export const MONSTERS = {
  wolf: { glyph: 'w', name: 'wolf', hp: 6, damage: [2, 4], sight: 7 },
  cat: { glyph: 'c', name: 'crag cat', hp: 8, damage: [3, 5], sight: 8 },
  beast: { glyph: 'B', name: 'the beast', hp: 20, damage: [4, 7], sight: 9 },
};

// Gear, in the order the HUD lists it. `startsWith` marks what the
// adventurer carries from the trailhead.
export const GEAR = [
  { key: 'torch', label: 'Torch', startsWith: true },
  { key: 'rope', label: 'Rope', startsWith: false },
  { key: 'crampons', label: 'Crampons', startsWith: false },
  { key: 'lantern', label: 'Lantern', startsWith: false },
  { key: 'horn', label: 'Horn', startsWith: false },
  { key: 'rations', label: 'Rations', startsWith: true },
];

// The three quests, one per seed. Each names its goal, its target, and the
// words the shrine or the beast answers to.
export const QUESTS = {
  relic: {
    type: 'relic',
    title: 'Recover the Relic',
    goal: 'Find the Sunken Relic in Region 9, then return to Region 1.',
    targetLabel: 'the Sunken Relic',
    doneLabel: 'Relic recovered — return to Region 1',
  },
  curse: {
    type: 'curse',
    title: 'Break the Curse',
    goal: 'Break the old curse at the shrine in Region 9, then return to Region 1.',
    targetLabel: 'the old shrine',
    doneLabel: 'Curse broken — return to Region 1',
  },
  beast: {
    type: 'beast',
    title: 'Drive Out the Beast',
    goal: 'Drive the beast from its den in Region 9, then return to Region 1.',
    targetLabel: 'the beast',
    doneLabel: 'Beast driven out — return to Region 1',
  },
};

// The clue is always true: it names the quest's region, the ice field's
// price, and the cliff's price. The seed only changes which quest it names.
export function clueText(quest) {
  return `The ${quest.targetLabel} waits in Region 9, the Summit. ` +
    `The ice of Region 5 takes CRAMPONS; the cliff to Region 7 takes ROPE. ` +
    `What the pass gives, the pass can take back.`;
}

// Colours, one per idea: stone, trail, danger, gear, quest, and the player.
export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#151a24',
  panelEdge: '#2c3648',
  text: '#e8e4d8',
  muted: '#9aa3b2',
  dim: '#5a6373',
  mapFloor: '#b9b3a4',
  mapScree: '#8f887a',
  mapSnow: '#cfe3ee',
  mapIce: '#7fd4e8',
  mapCliff: '#e8a34c',
  mapWall: '#4a5261',
  mapPine: '#5f9e6a',
  mapBoulder: '#8a8f98',
  mapPeak: '#c9c2b2',
  mapRubble: '#a8573c',
  player: '#ffd94d',
  wolf: '#c98a5a',
  cat: '#b58ad4',
  beast: '#e05a4e',
  relic: '#ffd94d',
  shrine: '#9fd4ff',
  cairn: '#9fd4ff',
  trailhead: '#7fd4a8',
  hpGood: '#7fd4a8',
  hpLow: '#e05a4e',
  quest: '#ffd94d',
  gear: '#9fd4ff',
  banner: '#ffd94d',
};

// The font is the system's monospace stack: nothing is fetched, so the game
// plays with no network at all.
export const FONT = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';
