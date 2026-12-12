// The run itself: one lantern-bearer, one level at a time, a clock that
// never stops and oil that always burns. Pure state and rules — rendering
// and input live elsewhere, so the autopilot can play this exact world.
import { generateLevel, TILE_FLOOR, TILE_GATE, TILE_WALL } from './maze-generator.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_DARK = 'dark'; // the timer ran out

export const EVENT_NONE = 0;
export const EVENT_STEP = 1;
export const EVENT_KEY = 2;
export const EVENT_GATE = 4;
export const EVENT_FLASK = 8;
export const EVENT_CLEAR = 16;
export const EVENT_TIMEOUT = 32;
export const EVENT_BUMP = 64;

const STEP_SECONDS = 0.16; // one tile of walking
const DASH_SECONDS = 0.085;
const OIL_FULL = 100;
const OIL_BURN_PER_SECOND = 1.05; // a level's light lasts ~95 s unaided
const OIL_PER_FLASK = 38;

export class World {
  constructor(seed) {
    this.seed = seed;
    this.resetRun();
  }

  resetRun() {
    this.level = 1;
    this.totalSteps = 0;
    this.totalSeconds = 0;
    this.score = 0;
    this.screen = SCREEN_TITLE;
    this.loadLevel(this.level);
  }

  loadLevel(level) {
    this.level = level;
    const random = makeRandom(this.seed * 100003 + level * 7919);
    this.map = generateLevel(random, level);
    this.player = {
      x: this.map.start.x,
      y: this.map.start.y,
      drawX: this.map.start.x,
      drawY: this.map.start.y,
      fromX: this.map.start.x,
      fromY: this.map.start.y,
      moveT: 1,
      moveSeconds: STEP_SECONDS,
      facing: 1,
      keysHeld: 0,
    };
    this.steps = 0;
    this.secondsLeft = this.map.shape.seconds;
    this.secondsUsed = 0;
    this.oil = OIL_FULL;
    this.explored = new Uint8Array(this.map.width * this.map.height);
    this.message = '';
    this.messageT = 0;
    this.clearBonus = 0;
    this.revealAround(this.player.x, this.player.y);
  }

  /** Lantern radius in tiles: bright at full oil, a candle-end near empty. */
  lanternRadius() {
    return 2.1 + (this.oil / OIL_FULL) * 3.4;
  }

  revealAround(cx, cy) {
    const radius = Math.ceil(this.lanternRadius()) + 1;
    const { width, height } = this.map;
    for (let y = cy - radius; y <= cy + radius; y += 1) {
      for (let x = cx - radius; x <= cx + radius; x += 1) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= (radius + 0.5) * (radius + 0.5)) {
          this.explored[y * width + x] = 1;
        }
      }
    }
  }

  tileAt(x, y) {
    if (x < 0 || y < 0 || x >= this.map.width || y >= this.map.height) return TILE_WALL;
    return this.map.tiles[y * this.map.width + x];
  }

  gateAt(x, y) {
    return this.map.gates.find((gate) => gate.x === x && gate.y === y) || null;
  }

  /**
   * Try to walk one tile. Returns an EVENT_* bitmask. Walking into a locked
   * gate with a key spends the key and opens it; without one it is a bump
   * and a hint — dead ends and locked doors both teach the map.
   */
  tryStep(dx, dy) {
    const player = this.player;
    if (player.moveT < 1) return EVENT_NONE;
    if (dx !== 0) player.facing = dx;
    const nx = player.x + dx;
    const ny = player.y + dy;
    const tile = this.tileAt(nx, ny);
    if (tile === TILE_WALL) {
      this.say('Solid stone. The lantern finds no way through.');
      return EVENT_BUMP;
    }
    let events = EVENT_STEP;
    if (tile === TILE_GATE) {
      const gate = this.gateAt(nx, ny);
      if (gate && !gate.open) {
        if (player.keysHeld <= 0) {
          this.say('A locked brass gate. Somewhere in the dark, a key.');
          return EVENT_BUMP;
        }
        player.keysHeld -= 1;
        gate.open = true;
        this.map.tiles[ny * this.map.width + nx] = TILE_FLOOR;
        this.say('The brass key turns. The gate swings open!');
        events |= EVENT_GATE;
      }
    }
    player.fromX = player.x;
    player.fromY = player.y;
    player.x = nx;
    player.y = ny;
    player.moveT = 0;
    this.steps += 1;
    this.totalSteps += 1;
    this.revealAround(nx, ny);
    events |= this.collectAt(nx, ny);
    if (nx === this.map.exit.x && ny === this.map.exit.y) {
      events |= this.finishLevel();
    }
    return events;
  }

  collectAt(x, y) {
    let events = EVENT_NONE;
    for (const key of this.map.keys) {
      if (!key.taken && key.x === x && key.y === y) {
        key.taken = true;
        this.player.keysHeld += 1;
        this.say('Brass key found! Now the gate.');
        events |= EVENT_KEY;
      }
    }
    for (const flask of this.map.flasks) {
      if (!flask.taken && flask.x === x && flask.y === y) {
        flask.taken = true;
        this.oil = Math.min(OIL_FULL, this.oil + OIL_PER_FLASK);
        this.say('Lantern oil — the light blooms again.');
        events |= EVENT_FLASK;
      }
    }
    return events;
  }

  finishLevel() {
    const timeBonus = Math.round(this.secondsLeft) * 10;
    const oilBonus = Math.round(this.oil) * 2;
    const par = this.map.solutionLength;
    const stepBonus = Math.max(0, (par * 2 - this.steps)) * 2;
    this.clearBonus = 500 + timeBonus + oilBonus + stepBonus;
    this.score += this.clearBonus;
    this.screen = SCREEN_CLEAR;
    return EVENT_CLEAR;
  }

  say(text) {
    this.message = text;
    this.messageT = 3.2;
  }

  /**
   * Advance the world by `dt` seconds. `intent` is {dx, dy, dash} or null.
   * The clock and the oil burn only while playing; the walk animation and
   * message fade run on every screen so panels settle smoothly.
   */
  step(dt, intent) {
    let events = EVENT_NONE;
    const player = this.player;
    if (player.moveT < 1) {
      player.moveT = Math.min(1, player.moveT + dt / player.moveSeconds);
      const t = player.moveT;
      const eased = t * t * (3 - 2 * t);
      player.drawX = player.fromX + (player.x - player.fromX) * eased;
      player.drawY = player.fromY + (player.y - player.fromY) * eased;
    } else {
      player.drawX = player.x;
      player.drawY = player.y;
      if (this.screen === SCREEN_PLAY && intent && (intent.dx !== 0 || intent.dy !== 0)) {
        player.moveSeconds = intent.dash ? DASH_SECONDS : STEP_SECONDS;
        events |= this.tryStep(intent.dx, intent.dy);
      }
    }
    if (this.messageT > 0) this.messageT = Math.max(0, this.messageT - dt);
    if (this.screen === SCREEN_PLAY) {
      this.secondsLeft -= dt;
      this.secondsUsed += dt;
      this.totalSeconds += dt;
      this.oil = Math.max(0, this.oil - OIL_BURN_PER_SECOND * dt);
      if (this.secondsLeft <= 0) {
        this.secondsLeft = 0;
        this.screen = SCREEN_DARK;
        events |= EVENT_TIMEOUT;
      }
    }
    return events;
  }

  /** Keys still hidden in this level (for the HUD's key tally). */
  keysRemaining() {
    return this.map.keys.filter((key) => !key.taken).length;
  }

  exploredFraction() {
    let seen = 0;
    for (let i = 0; i < this.explored.length; i += 1) seen += this.explored[i];
    return seen / this.explored.length;
  }
}
