// Labyrinth generation: a recursive-backtracker maze, lightly braided so a
// wrong turn costs time instead of ending the run, with the exit in the far
// corner, brass keys hidden in dead ends, and locked gates standing on the
// one true path — each key reachable before its gate, by construction.
import { randomInt, shuffled } from './random.js';

export const TILE_WALL = 0;
export const TILE_FLOOR = 1;
export const TILE_GATE = 2;

export const DIRECTIONS = [
  { dx: 1, dy: 0, name: 'east' },
  { dx: -1, dy: 0, name: 'west' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: 0, dy: -1, name: 'north' },
];

/** Level shapes: the maze grows, keys multiply, the clock tightens. */
export const LEVELS = [
  { cellsWide: 13, cellsHigh: 9, keys: 1, seconds: 80, oilFlasks: 2 },
  { cellsWide: 17, cellsHigh: 11, keys: 1, seconds: 95, oilFlasks: 3 },
  { cellsWide: 21, cellsHigh: 13, keys: 2, seconds: 130, oilFlasks: 4 },
  { cellsWide: 25, cellsHigh: 15, keys: 2, seconds: 160, oilFlasks: 5 },
  { cellsWide: 29, cellsHigh: 17, keys: 3, seconds: 200, oilFlasks: 6 },
];

export function levelShape(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const last = LEVELS[LEVELS.length - 1];
  const extra = level - LEVELS.length;
  return {
    cellsWide: last.cellsWide + extra * 2,
    cellsHigh: last.cellsHigh + extra,
    keys: Math.min(4, last.keys + Math.floor(extra / 2)),
    seconds: last.seconds + extra * 25,
    oilFlasks: last.oilFlasks + extra,
  };
}

/** Carve a perfect maze over a cellsWide × cellsHigh lattice of rooms. */
function carveMaze(random, cellsWide, cellsHigh) {
  const width = cellsWide * 2 + 1;
  const height = cellsHigh * 2 + 1;
  const tiles = new Uint8Array(width * height).fill(TILE_WALL);
  const visited = new Uint8Array(cellsWide * cellsHigh);
  const stack = [{ cx: 0, cy: 0 }];
  visited[0] = 1;
  tiles[width + 1] = TILE_FLOOR;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const nx = cell.cx + dir.dx;
      const ny = cell.cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cellsWide || ny >= cellsHigh) continue;
      if (visited[ny * cellsWide + nx]) continue;
      options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[randomInt(random, options.length)];
    const wallX = cell.cx * 2 + 1 + pick.dir.dx;
    const wallY = cell.cy * 2 + 1 + pick.dir.dy;
    tiles[wallY * width + wallX] = TILE_FLOOR;
    tiles[(pick.ny * 2 + 1) * width + (pick.nx * 2 + 1)] = TILE_FLOOR;
    visited[pick.ny * cellsWide + pick.nx] = 1;
    stack.push({ cx: pick.nx, cy: pick.ny });
  }
  return { tiles, width, height };
}

/** Knock out a few extra walls so loops exist: wrong turns cost, not kill. */
function braidMaze(random, maze, knockouts) {
  const { tiles, width, height } = maze;
  const knockedTiles = [];
  let guard = 0;
  while (knockedTiles.length < knockouts && guard < knockouts * 40) {
    guard += 1;
    const x = 1 + randomInt(random, width - 2);
    const y = 1 + randomInt(random, height - 2);
    if (tiles[y * width + x] !== TILE_WALL) continue;
    const horizontal = tiles[y * width + x - 1] === TILE_FLOOR && tiles[y * width + x + 1] === TILE_FLOOR;
    const vertical = tiles[(y - 1) * width + x] === TILE_FLOOR && tiles[(y + 1) * width + x] === TILE_FLOOR;
    if (horizontal === vertical) continue;
    tiles[y * width + x] = TILE_FLOOR;
    knockedTiles.push(y * width + x);
  }
  return knockedTiles;
}

/** Breadth-first distances from (sx, sy); `blocked` tiles count as walls. */
export function distanceField(maze, sx, sy, blocked) {
  const { tiles, width, height } = maze;
  const dist = new Int32Array(width * height).fill(-1);
  const queue = [sy * width + sx];
  dist[sy * width + sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    const x = at % width;
    const y = (at - x) / width;
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (dist[next] !== -1 || tiles[next] === TILE_WALL) continue;
      if (blocked && blocked.has(next)) continue;
      dist[next] = dist[at] + 1;
      queue.push(next);
    }
  }
  return dist;
}

/** The shortest path from (sx, sy) to (tx, ty) as tile indices, or null. */
export function shortestPath(maze, sx, sy, tx, ty, blocked) {
  const { width } = maze;
  const dist = distanceField(maze, tx, ty, blocked);
  if (dist[sy * width + sx] < 0) return null;
  const path = [sy * width + sx];
  let x = sx;
  let y = sy;
  while (x !== tx || y !== ty) {
    let stepped = false;
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= maze.height) continue;
      if (dist[ny * width + nx] === dist[y * width + x] - 1) {
        x = nx;
        y = ny;
        path.push(y * width + x);
        stepped = true;
        break;
      }
    }
    if (!stepped) return null;
  }
  return path;
}

function openNeighbours(maze, x, y) {
  let count = 0;
  for (const dir of DIRECTIONS) {
    if (maze.tiles[(y + dir.dy) * maze.width + (x + dir.dx)] !== TILE_WALL) count += 1;
  }
  return count;
}

/**
 * Build one level: maze, start, exit, keys in far dead ends, gates on the
 * solution path (each key placed in the region reachable before its gate),
 * and oil flasks scattered on the way.
 */
export function generateLevel(random, level) {
  const shape = levelShape(level);
  const start = { x: 1, y: 1 };
  let maze = null;
  let solution = null;
  let gates = [];
  // Gates must matter: each stands on a cut tile of the solution path —
  // remove it and the exit is unreachable, braided loops notwithstanding.
  // Re-carve until enough cut tiles exist (a perfect maze is all cut tiles,
  // so this converges fast even after braiding).
  for (let attempt = 0; attempt < 60; attempt += 1) {
    maze = carveMaze(random, shape.cellsWide, shape.cellsHigh);
    braidMaze(random, maze, Math.floor(shape.cellsWide * shape.cellsHigh * 0.05));
    const exitTry = { x: maze.width - 2, y: maze.height - 2 };
    solution = shortestPath(maze, start.x, start.y, exitTry.x, exitTry.y, null);
    const cutTiles = [];
    const from = Math.floor(solution.length * 0.35);
    const to = Math.floor(solution.length * 0.92);
    for (let i = from; i < to; i += 1) {
      const at = solution[i];
      if (!shortestPath(maze, start.x, start.y, exitTry.x, exitTry.y, new Set([at]))) {
        cutTiles.push(at);
      }
    }
    if (cutTiles.length >= shape.keys) {
      gates = [];
      for (let i = 0; i < shape.keys; i += 1) {
        const pick = cutTiles[Math.floor(((i + 1) * cutTiles.length) / (shape.keys + 1))];
        if (!gates.includes(pick)) gates.push(pick);
      }
      if (gates.length === shape.keys) break;
    }
    gates = [];
  }
  const { tiles, width, height } = maze;
  const exit = { x: width - 2, y: height - 2 };
  for (const at of gates) tiles[at] = TILE_GATE;

  // Each key hides in a dead end reachable without crossing its own gate
  // (earlier gates may be crossed: their keys come first).
  const keys = [];
  const taken = new Set([start.y * width + start.x, exit.y * width + exit.x, ...gates]);
  for (let i = 0; i < shape.keys; i += 1) {
    const blocked = new Set(gates.slice(i));
    const dist = distanceField(maze, start.x, start.y, blocked);
    const deadEnds = [];
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const at = y * width + x;
        if (tiles[at] !== TILE_FLOOR || taken.has(at) || dist[at] < 8) continue;
        if (openNeighbours(maze, x, y) === 1) deadEnds.push({ at, dist: dist[at] });
      }
    }
    deadEnds.sort((a, b) => b.dist - a.dist);
    const pool = deadEnds.slice(0, Math.max(3, Math.floor(deadEnds.length / 3)));
    const pick = pool.length > 0
      ? pool[randomInt(random, pool.length)].at
      : solution[Math.floor(solution.length * 0.25)];
    keys.push({ x: pick % width, y: Math.floor(pick / width), taken: false });
    taken.add(pick);
  }

  // Oil flasks: floor tiles a fair walk from the start, never on the path's
  // first steps, so detouring for light is a real choice.
  const distAll = distanceField(maze, start.x, start.y, null);
  const flaskSpots = [];
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const at = y * width + x;
      if (tiles[at] === TILE_FLOOR && !taken.has(at) && distAll[at] > 10) flaskSpots.push(at);
    }
  }
  const flasks = shuffled(random, flaskSpots)
    .slice(0, shape.oilFlasks)
    .map((at) => ({ x: at % width, y: Math.floor(at / width), taken: false }));

  return {
    level,
    shape,
    tiles,
    width,
    height,
    start,
    exit,
    keys,
    gates: gates.map((at) => ({ x: at % width, y: Math.floor(at / width), open: false })),
    flasks,
    solutionLength: solution.length,
  };
}
