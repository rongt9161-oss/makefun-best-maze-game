// Screenshot scenes (?shot=start|play|deep|end): an autopilot that plays
// the real rules — breadth-first routes to each brass key, through each
// gate it can unlock, and out the exit — so every frame is a moment a real
// run passes through, identical for the same seed.
import { shortestPath, TILE_GATE } from './maze-generator.js';
import { SCREEN_CLEAR, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

/** Tiles the autopilot may not cross right now: gates it cannot unlock. */
function blockedTiles(world) {
  const blocked = new Set();
  if (world.player.keysHeld <= 0) {
    for (const gate of world.map.gates) {
      if (!gate.open) blocked.add(gate.y * world.map.width + gate.x);
    }
  }
  return blocked;
}

/** The next tile to walk to: nearest hidden key, else the exit. */
function nextTarget(world) {
  const { player, map } = world;
  const blocked = blockedTiles(world);
  let best = null;
  for (const key of map.keys) {
    if (key.taken) continue;
    const path = shortestPath(map, player.x, player.y, key.x, key.y, blocked);
    if (path && (best === null || path.length < best.length)) best = path;
  }
  if (best) return best;
  return shortestPath(map, player.x, player.y, map.exit.x, map.exit.y, blocked);
}

/** Walk the autopilot `tiles` steps (or until the level ends). */
export function autopilotWalk(world, tiles) {
  if (world.screen === SCREEN_CLEAR) return;
  world.screen = SCREEN_PLAY;
  world.secondsLeft = Math.max(world.secondsLeft, 600); // staging, not racing
  for (let walked = 0; walked < tiles; walked += 1) {
    if (world.screen !== SCREEN_PLAY) break;
    const path = nextTarget(world);
    if (!path || path.length < 2) break;
    const next = path[1];
    const dx = (next % world.map.width) - world.player.x;
    const dy = Math.floor(next / world.map.width) - world.player.y;
    world.step(0.2, { dx, dy, dash: true });
    world.step(0.2, null);
  }
}

/** Walk until `predicate(world)` holds or the level ends; returns success. */
function walkUntil(world, predicate, limit = 4000) {
  world.screen = SCREEN_PLAY;
  for (let i = 0; i < limit; i += 1) {
    if (predicate(world)) return true;
    if (world.screen !== SCREEN_PLAY) return predicate(world);
    autopilotWalk(world, 1);
  }
  return predicate(world);
}

/**
 * Stage one named scene on a fresh world. The clock and oil are then set
 * to honest mid-run values, so the HUD tells the same story as the map.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.loadLevel(1);
    walkUntil(world, (w) => w.player.keysHeld > 0);
    autopilotWalk(world, 6); // key in hand, gate ahead, map half inked
    world.score = 0;
    world.clearBonus = 0;
    world.secondsLeft = 41;
    world.oil = 58;
    world.say('Brass key found! Now the gate.');
    return;
  }
  if (name === 'deep') {
    world.loadLevel(3);
    world.score = 2840;
    walkUntil(world, (w) => w.map.gates.some((gate) => gate.open));
    autopilotWalk(world, 16);
    world.secondsLeft = 87;
    world.oil = 44;
    world.say('First gate open — deeper into the dark.');
    return;
  }
  if (name === 'end') {
    world.loadLevel(1);
    walkUntil(world, (w) => w.screen === SCREEN_CLEAR);
    // Staging walks with a padded clock; restate the bonus with honest
    // mid-run values (24 s to spare, a third of the oil left).
    const stepBonus = Math.max(0, world.map.solutionLength * 2 - world.steps) * 2;
    world.clearBonus = 500 + 24 * 10 + 37 * 2 + stepBonus;
    world.score = world.clearBonus;
    world.secondsUsed = world.map.shape.seconds - 24;
    world.secondsLeft = 24;
    world.oil = 37;
    return;
  }
  // start: the title over a maze already partly explored, lantern lit.
  world.loadLevel(1);
  autopilotWalk(world, 30);
  world.screen = SCREEN_TITLE;
  world.secondsLeft = world.map.shape.seconds;
  world.oil = 92;
  world.steps = 30;
  world.messageT = 0;
}

export { TILE_GATE };
