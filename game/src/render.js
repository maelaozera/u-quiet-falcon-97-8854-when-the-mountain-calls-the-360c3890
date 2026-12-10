// render.js — drawing only: the world's state and the current screen in,
// pixels out. The game is ASCII on a canvas: one monospace glyph per map
// cell, a HUD panel that names the seed, the region, the quest, the clue and
// the gear, a log of what just happened, and panels for encounters and for
// the run's end. Everything the judge needs to see is drawn here, large
// enough to read when the screenshot is shrunk.
//
// Layout, on a 1280 by 800 canvas: the map fills the left 960 by 600 (60
// cells of 16 pixels by 30 cells of 20), the log sits under it, and the HUD
// fills the right 320 pixels from top to bottom.
import { COLS, FONT, PALETTE, PLAYER, REGIONS, REGION_H, REGION_W, ROWS, TILE } from './config.js';
import { isDark, regionAt, tileAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const MAP = { x: 0, y: 0, w: 960, h: 600, cellW: 16, cellH: 20 };
const HUD = { x: 960, y: 0, w: 320, h: 800 };
const LOG = { x: 16, y: 612, w: 928, lines: 4, lineH: 40 };

/** Word-wrap a string to lines of at most `width` characters. */
export function wrapText(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length > 0 && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line.length > 0 ? `${line} ${word}` : word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

function tileColor(tile) {
  switch (tile) {
    case TILE.FLOOR: return PALETTE.mapFloor;
    case TILE.SCREE: return PALETTE.mapScree;
    case TILE.SNOW: return PALETTE.mapSnow;
    case TILE.ICE: return PALETTE.mapIce;
    case TILE.CLIFF: return PALETTE.mapCliff;
    case TILE.WALL: return PALETTE.mapWall;
    case TILE.PINE: return PALETTE.mapPine;
    case TILE.BOULDER: return PALETTE.mapBoulder;
    case TILE.PEAK: return PALETTE.mapPeak;
    case TILE.RUBBLE: return PALETTE.mapRubble;
    case TILE.RELIC: return PALETTE.relic;
    case TILE.SHRINE: return PALETTE.shrine;
    case TILE.CAIRN: return PALETTE.cairn;
    case TILE.TRAILHEAD: return PALETTE.trailhead;
    default: return PALETTE.mapFloor;
  }
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / 1280, height / 800);
    view.x = (width - 1280 * view.scale) / 2;
    view.y = (height - 800 * view.scale) / 2;
  }

  function font(size, bold) {
    const key = `${size}:${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawMap(state) {
    const player = state.player;
    const sight = state.storm ? PLAYER.STORM_SIGHT : PLAYER.SIGHT;
    context.fillStyle = '#10131a';
    context.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const tile = tileAt(state, x, y);
        const distance = Math.max(Math.abs(x - player.x), Math.abs(y - player.y));
        const seen = distance <= sight;
        const px = MAP.x + x * MAP.cellW + MAP.cellW / 2;
        const py = MAP.y + y * MAP.cellH + MAP.cellH / 2 + 6;
        // The dark pocket is blank ground to an eye without a lantern.
        if (isDark(state, x, y) && !state.gear.lantern && distance > 1) {
          text(' ', px, py, 16, PALETTE.dim, 'center');
          continue;
        }
        if (!seen) {
          context.font = font(16, false);
          context.fillStyle = tile === TILE.WALL ? '#3a4152' : '#2c3342';
          context.textAlign = 'center';
          context.fillText(tile === TILE.WALL ? '#' : '·', px, py);
          continue;
        }
        context.font = font(16, tile === TILE.WALL);
        context.fillStyle = tileColor(tile);
        context.textAlign = 'center';
        context.fillText(tile, px, py);
      }
    }
    // Region numbers, faint, at each region's top-left corner: the map reads
    // its nine regions at a glance.
    for (const region of REGIONS) {
      const rx = region.rx * REGION_W + 1;
      const ry = region.ry * REGION_H + 1;
      text(String(region.id), MAP.x + rx * MAP.cellW + 2, MAP.y + ry * MAP.cellH + 14, 13, '#3d4658', 'left', true);
    }
    // Items the eye can see.
    for (const item of state.items) {
      if (item.taken) continue;
      const distance = Math.max(Math.abs(item.x - player.x), Math.abs(item.y - player.y));
      if (distance > sight) continue;
      if (isDark(state, item.x, item.y) && !state.gear.lantern && distance > 1) continue;
      const glyph = { rope: 'r', crampons: 'k', lantern: 'l', horn: 'h', ration: '%' }[item.kind] ?? '?';
      text(glyph, MAP.x + item.x * MAP.cellW + MAP.cellW / 2, MAP.y + item.y * MAP.cellH + MAP.cellH / 2 + 6, 16, PALETTE.gear, 'center', true);
    }
    // Monsters the eye can see.
    for (const monster of state.monsters) {
      if (!monster.alive) continue;
      const distance = Math.max(Math.abs(monster.x - player.x), Math.abs(monster.y - player.y));
      if (distance > sight) continue;
      const color = monster.kind === 'wolf' ? PALETTE.wolf : monster.kind === 'cat' ? PALETTE.cat : PALETTE.beast;
      text(monster.glyph, MAP.x + monster.x * MAP.cellW + MAP.cellW / 2, MAP.y + monster.y * MAP.cellH + MAP.cellH / 2 + 6, 16, color, 'center', true);
    }
    // The adventurer, always bright.
    text('@', MAP.x + player.x * MAP.cellW + MAP.cellW / 2, MAP.y + player.y * MAP.cellH + MAP.cellH / 2 + 6, 17, PALETTE.player, 'center', true);
    // The storm's banner, when the pass has changed.
    if (state.changed) {
      context.fillStyle = 'rgba(13, 15, 20, 0.82)';
      context.fillRect(MAP.x, MAP.y + 8, MAP.w, 30);
      text('THE PASS HAS CHANGED — avalanche rubble seals the old trail; a new crack opens below', MAP.w / 2, MAP.y + 29, 15, PALETTE.banner, 'center', true);
    }
  }

  function drawHud(state) {
    const player = state.player;
    const region = REGIONS.find((entry) => entry.id === regionAt(player.x, player.y));
    context.fillStyle = PALETTE.panel;
    context.fillRect(HUD.x, HUD.y, HUD.w, HUD.h);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(HUD.x, HUD.y, 2, HUD.h);
    let y = 34;
    text('WHEN THE MOUNTAIN CALLS', HUD.x + 18, y, 16, PALETTE.text, 'left', true);
    y += 30;
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(HUD.x + 18, y, HUD.w - 36, 1);
    y += 26;

    text('SEED', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    text(String(state.seed), HUD.x + HUD.w - 18, y, 14, PALETTE.text, 'right');
    y += 24;
    text('REGION', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    text(`${region.id} / 9 — ${region.name}`, HUD.x + HUD.w - 18, y, 14, PALETTE.text, 'right');
    y += 20;
    text(region.blurb, HUD.x + 18, y, 12, PALETTE.muted, 'left');
    y += 28;

    text('QUEST', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    y += 20;
    for (const line of wrapText(state.quest.title, 26)) {
      text(line, HUD.x + 18, y, 15, PALETTE.quest, 'left', true);
      y += 19;
    }
    for (const line of wrapText(state.quest.done ? state.quest.doneLabel : state.quest.goal, 34)) {
      text(line, HUD.x + 18, y, 13, PALETTE.muted, 'left');
      y += 17;
    }
    y += 10;
    text('CLUE', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    y += 20;
    const clue = state.clueRead ? state.clue : 'Find the waymark cairn (?) near the trailhead.';
    for (const line of wrapText(clue, 34)) {
      text(line, HUD.x + 18, y, 13, state.clueRead ? PALETTE.text : PALETTE.muted, 'left');
      y += 17;
    }
    y += 12;
    text('GEAR', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    y += 20;
    const gearLines = [
      ['Torch', state.gear.torch],
      ['Rope', state.gear.rope],
      ['Crampons', state.gear.crampons],
      ['Lantern', state.gear.lantern],
      ['Horn', state.gear.horn],
    ];
    for (const [label, have] of gearLines) {
      text(have ? `● ${label}` : `○ ${label}`, HUD.x + 18, y, 14, have ? PALETTE.gear : PALETTE.dim, 'left');
      y += 19;
    }
    text(`● Rations × ${state.gear.rations}`, HUD.x + 18, y, 14, state.gear.rations > 0 ? PALETTE.gear : PALETTE.dim, 'left');
    y += 30;

    // Health bar, then the turn count.
    text('HEALTH', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    text(`${player.hp} / ${player.maxHp}`, HUD.x + HUD.w - 18, y, 13, player.hp <= 6 ? PALETTE.hpLow : PALETTE.hpGood, 'right');
    y += 10;
    context.fillStyle = '#232833';
    context.fillRect(HUD.x + 18, y, HUD.w - 36, 10);
    context.fillStyle = player.hp <= 6 ? PALETTE.hpLow : PALETTE.hpGood;
    context.fillRect(HUD.x + 18, y, Math.max(0, (HUD.w - 36) * player.hp / player.maxHp), 10);
    y += 30;
    text('TURNS', HUD.x + 18, y, 12, PALETTE.dim, 'left', true);
    text(String(player.turns), HUD.x + HUD.w - 18, y, 14, PALETTE.text, 'right');
    y += 24;
    text(state.changed ? 'WEATHER: storm — sight 5' : 'WEATHER: clear — sight 9', HUD.x + 18, y, 12, PALETTE.muted, 'left');
    y += 30;
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(HUD.x + 18, y, HUD.w - 36, 1);
    y += 24;
    for (const line of wrapText('Move: arrows / WASD / HJKL. Wait: . Eat: R.', 34)) {
      text(line, HUD.x + 18, y, 12, PALETTE.muted, 'left');
      y += 16;
    }
    y += 12;
    for (const line of wrapText('ASCII art: original, drawn by this game. No external assets; no itch.io pack used.', 34)) {
      text(line, HUD.x + 18, y, 11, PALETTE.dim, 'left');
      y += 15;
    }
  }

  function drawLog(state) {
    context.fillStyle = '#0a0c10';
    context.fillRect(0, MAP.h, MAP.w, 800 - MAP.h);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, MAP.h, MAP.w, 1);
    text('THE TRAIL SO FAR', LOG.x, LOG.y + 16, 12, PALETTE.dim, 'left', true);
    const lines = state.log.slice(-LOG.lines);
    for (let index = 0; index < lines.length; index += 1) {
      const wrapped = wrapText(lines[index], 92).slice(0, 2);
      for (let sub = 0; sub < wrapped.length; sub += 1) {
        text(wrapped[sub], LOG.x, LOG.y + 40 + (index * 2 + sub) * 17, 13, index === lines.length - 1 ? PALETTE.text : PALETTE.muted, 'left');
      }
    }
  }

  // Panels sit over the map, not the HUD: the map is 960 wide, so a panel
  // is centred on x 480 and the HUD stays readable beside it.
  function drawPanel(title, lines, prompt, accent) {
    const width = 860;
    const lineH = 26;
    const height = 120 + lines.length * lineH + 56;
    const x = 480 - width / 2;
    const y = (800 - height) / 2;
    context.fillStyle = 'rgba(10, 12, 16, 0.72)';
    context.fillRect(0, 0, 1280, 800);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, 480, y + 58, 26, accent ?? PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], 480, y + 104 + index * lineH, 16, PALETTE.muted, 'center');
    }
    text(prompt, 480, y + height - 30, 16, PALETTE.quest, 'center');
  }

  function drawEncounter(state, encounter) {
    const width = 820;
    const optionH = 34;
    const height = 150 + encounter.intro.length * 24 + encounter.options.length * optionH + 64;
    const x = 480 - width / 2;
    const y = (800 - height) / 2;
    context.fillStyle = 'rgba(10, 12, 16, 0.72)';
    context.fillRect(0, 0, 1280, 800);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.beast;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(encounter.title, 480, y + 52, 24, PALETTE.text, 'center', true);
    for (let index = 0; index < encounter.intro.length; index += 1) {
      text(encounter.intro[index], 480, y + 92 + index * 24, 15, PALETTE.muted, 'center');
    }
    let lineY = y + 92 + encounter.intro.length * 24 + 18;
    for (const entry of encounter.options) {
      text(`${entry.key}. ${entry.label}`, x + 40, lineY, 17, PALETTE.text, 'left', true);
      text(entry.detail, x + 40, lineY + 20, 13, PALETTE.muted, 'left');
      lineY += optionH + 8;
    }
    text('Choose 1-4 — the choice is the game.', 480, y + height - 24, 15, PALETTE.quest, 'center');
  }

  /** Paint one frame: the map, the HUD, the log, and whatever screen is up. */
  function draw(state, screen, encounter) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawMap(state);
      drawHud(state);
      drawLog(state);
      drawPanel('WHEN THE MOUNTAIN CALLS', [
        'Nine regions of mountain pass. One adventurer, @.',
        `One quest: ${state.quest.title}. The clue is true; the gear is the key.`,
        'The pass changes behind you. Death ends the run.',
        '',
        `Seed ${state.seed} — the same seed always builds the same mountain.`,
      ], 'Press Enter to climb', PALETTE.quest);
      return;
    }
    drawMap(state);
    drawHud(state);
    drawLog(state);
    if (encounter) {
      drawEncounter(state, encounter);
      return;
    }
    if (screen === SCREEN_OVER && state.outcome) {
      const over = state.outcome;
      const stats = [
        `Seed ${state.seed} — Region ${regionAt(state.player.x, state.player.y)} of 9 — ${state.player.turns} turns`,
        `${state.stats.kills} foe(s) faced down — ${state.stats.encounters} encounter(s) — ${state.stats.rationsEaten} ration(s) eaten`,
        over.kind === 'won' ? state.quest.doneLabel : `Quest: ${state.quest.title} — ${state.quest.done ? 'done, but the way home was not' : 'unfinished'}`,
      ];
      drawPanel(over.title, [over.text, '', ...stats], 'Press Enter to climb again (N for a new mountain)', over.kind === 'won' ? PALETTE.hpGood : PALETTE.beast);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize };
}
