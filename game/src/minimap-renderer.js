// The map that fills as you go: explored corridors ink themselves in,
// unexplored stone stays blank parchment, and the exit is always marked —
// a way out worth finding, even before you have seen the way there.
import { TILE_FLOOR, TILE_GATE } from './maze-generator.js';

export function drawMinimap(ctx, world, x, y, maxWidth, maxHeight) {
  const { map } = world;
  const cell = Math.max(3, Math.floor(Math.min(maxWidth / map.width, maxHeight / map.height)));
  const width = cell * map.width;
  const height = cell * map.height;

  ctx.save();
  // Parchment panel with a brass edge.
  ctx.fillStyle = 'rgba(16, 18, 38, 0.88)';
  ctx.strokeStyle = 'rgba(232, 184, 96, 0.85)';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 8, y - 26, width + 16, height + 36, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8b860';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP · fills as you explore', x, y - 10);

  for (let ty = 0; ty < map.height; ty += 1) {
    for (let tx = 0; tx < map.width; tx += 1) {
      const at = ty * map.width + tx;
      if (!world.explored[at]) continue;
      const tile = map.tiles[at];
      if (tile === TILE_FLOOR) ctx.fillStyle = '#8f9bb8';
      else if (tile === TILE_GATE) ctx.fillStyle = '#e8b860';
      else ctx.fillStyle = '#39406b';
      ctx.fillRect(x + tx * cell, y + ty * cell, cell, cell);
    }
  }

  // Keys the lantern has already seen sparkle on the map.
  for (const key of map.keys) {
    if (key.taken || !world.explored[key.y * map.width + key.x]) continue;
    ctx.fillStyle = '#ffd970';
    ctx.beginPath();
    ctx.arc(x + (key.x + 0.5) * cell, y + (key.y + 0.5) * cell, Math.max(2.4, cell * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }

  // The exit: always marked, pulsing gold, the promise at the map's edge.
  const pulse = 0.72 + 0.28 * Math.sin(performance.now() / 280);
  ctx.fillStyle = `rgba(255, 201, 64, ${pulse})`;
  ctx.beginPath();
  ctx.arc(x + (map.exit.x + 0.5) * cell, y + (map.exit.y + 0.5) * cell, Math.max(3.4, cell * 0.52), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('EXIT', x + width, y - 10);

  // You are the warm dot.
  ctx.fillStyle = '#ffb347';
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(
    x + (world.player.drawX + 0.5) * cell,
    y + (world.player.drawY + 0.5) * cell,
    Math.max(3, cell * 0.44),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  return { width, height };
}

export function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
