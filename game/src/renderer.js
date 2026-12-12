// Drawing the dark: indigo stone walls with lit top edges, warm floor
// tiles, a lantern glow that breathes, and darkness that swallows whatever
// the light cannot reach. The HUD never hides: level, clock, steps, keys,
// oil — a run that is timed and counted, readable at a glance.
import { TILE_GATE, TILE_WALL } from './maze-generator.js';
import { SCREEN_CLEAR, SCREEN_DARK, SCREEN_TITLE } from './world.js';
import { drawMinimap, roundRect } from './minimap-renderer.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800; // nominal; the live height adapts to the window
const TILE = 58;
const HUD_HEIGHT = 64;

const PALETTE = {
  abyss: '#0a0e26',
  wallFace: '#39437e',
  wallTop: '#5a6ab5',
  wallEdge: '#8b9bdb',
  floorA: '#262e5e',
  floorB: '#202753',
  floorExplored: '#232a55',
  gold: '#ffc940',
  brass: '#e8b860',
  parchment: '#f3e5c3',
  danger: '#ff6b5e',
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cameraX = 0;
    this.cameraY = 0;
    this.viewHeight = VIEW_HEIGHT;
    this.shake = 0;
  }

  resize() {
    // Fill the window exactly: width is the fixed logical 1280, height
    // adapts, so there are never letterbox bars in play or screenshots.
    this.canvas.width = Math.round(window.innerWidth * window.devicePixelRatio);
    this.canvas.height = Math.round(window.innerHeight * window.devicePixelRatio);
    this.scale = this.canvas.width / VIEW_WIDTH;
    this.viewHeight = this.canvas.height / this.scale;
  }

  /** Screen point -> tile coordinates, for click-to-step. */
  screenToTile(clientX, clientY, world) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * VIEW_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * this.viewHeight;
    return {
      x: Math.floor((x - VIEW_WIDTH / 2) / TILE + world.player.drawX + 0.5),
      y: Math.floor((y - (this.viewHeight + HUD_HEIGHT) / 2) / TILE + world.player.drawY + 0.5),
    };
  }

  draw(world, now) {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.fillStyle = PALETTE.abyss;
    ctx.fillRect(0, 0, VIEW_WIDTH, this.viewHeight);
    this.followCamera(world);
    this.drawMaze(world, now);
    this.drawDarkness(world, now);
    this.drawHud(world);
    drawMinimap(ctx, world, VIEW_WIDTH - 316, HUD_HEIGHT + 34, 292, 300);
    this.drawExitCompass(world);
    if (world.messageT > 0 && world.screen !== SCREEN_TITLE) this.drawMessage(world);
    if (world.screen === SCREEN_TITLE) this.drawTitle(world, now);
    if (world.screen === SCREEN_CLEAR) this.drawClear(world);
    if (world.screen === SCREEN_DARK) this.drawDark(world);
  }

  followCamera(world) {
    const targetX = world.player.drawX;
    const targetY = world.player.drawY;
    if (this.cameraX === 0 && this.cameraY === 0) {
      this.cameraX = targetX;
      this.cameraY = targetY;
    }
    this.cameraX += (targetX - this.cameraX) * 0.16;
    this.cameraY += (targetY - this.cameraY) * 0.16;
  }

  tileToScreen(tx, ty) {
    return {
      x: VIEW_WIDTH / 2 + (tx - this.cameraX - 0.5) * TILE,
      y: (this.viewHeight + HUD_HEIGHT) / 2 + (ty - this.cameraY - 0.5) * TILE,
    };
  }

  drawMaze(world, now) {
    const ctx = this.ctx;
    const { map } = world;
    const minTx = Math.max(0, Math.floor(this.cameraX - VIEW_WIDTH / TILE / 2 - 1));
    const maxTx = Math.min(map.width - 1, Math.ceil(this.cameraX + VIEW_WIDTH / TILE / 2 + 1));
    const minTy = Math.max(0, Math.floor(this.cameraY - this.viewHeight / TILE / 2 - 1));
    const maxTy = Math.min(map.height - 1, Math.ceil(this.cameraY + this.viewHeight / TILE / 2 + 1));
    for (let ty = minTy; ty <= maxTy; ty += 1) {
      for (let tx = minTx; tx <= maxTx; tx += 1) {
        const at = ty * map.width + tx;
        const { x, y } = this.tileToScreen(tx, ty);
        if (!world.explored[at]) {
          // Unexplored stone: a whisper of grid so the dark has texture,
          // but no hint of where the corridors run.
          ctx.fillStyle = (tx + ty) % 2 === 0 ? '#0d1230' : '#0b1029';
          ctx.fillRect(x, y, TILE, TILE);
          continue;
        }
        const tile = map.tiles[at];
        if (tile === TILE_WALL) this.drawWall(x, y, tx, ty);
        else {
          ctx.fillStyle = (tx + ty) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = 'rgba(107,124,196,0.16)';
          ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
          if (tile === TILE_GATE) this.drawGate(x, y, now);
        }
      }
    }
    this.drawExit(world, now);
    for (const flask of map.flasks) if (!flask.taken) this.drawFlask(world, flask, now);
    for (const key of map.keys) if (!key.taken) this.drawKey(world, key, now);
    this.drawPlayer(world, now);
  }

  drawWall(x, y, tx, ty) {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.wallFace;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 14);
    ctx.fillStyle = PALETTE.wallEdge;
    ctx.fillRect(x + 3, y + 3, TILE - 6, 4);
    // A brick seam or two, seeded by position so walls feel built, not tiled.
    ctx.fillStyle = 'rgba(10,13,32,0.35)';
    const seam = ((tx * 31 + ty * 17) % 3) * 12 + 14;
    ctx.fillRect(x + 6, y + seam, TILE - 12, 2);
  }

  drawGate(x, y, now) {
    const ctx = this.ctx;
    ctx.fillStyle = '#3a2c14';
    ctx.fillRect(x + 4, y + 2, TILE - 8, TILE - 4);
    ctx.fillStyle = PALETTE.brass;
    for (let i = 0; i < 4; i += 1) ctx.fillRect(x + 10 + i * 11, y + 4, 5, TILE - 8);
    ctx.fillRect(x + 4, y + TILE / 2 - 4, TILE - 8, 8);
    // The keyhole glows so the goal reads from across the room.
    const glow = 0.65 + 0.35 * Math.sin(now / 300);
    ctx.fillStyle = `rgba(255,217,112,${glow})`;
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + TILE / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + TILE / 2 - 2, y + TILE / 2, 4, 9);
  }

  drawExit(world, now) {
    const ctx = this.ctx;
    const { x, y } = this.tileToScreen(world.map.exit.x, world.map.exit.y);
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    const pulse = 1 + 0.08 * Math.sin(now / 260);
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.5);
    halo.addColorStop(0, 'rgba(255,201,64,0.55)');
    halo.addColorStop(1, 'rgba(255,201,64,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - TILE * 1.5, cy - TILE * 1.5, TILE * 3, TILE * 3);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,233,168,0.9)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', cx, y - 8);
  }

  drawKey(world, key, now) {
    if (!world.explored[key.y * world.map.width + key.x]) return;
    const ctx = this.ctx;
    const { x, y } = this.tileToScreen(key.x, key.y);
    const cx = x + TILE / 2;
    const cy = y + TILE / 2 + Math.sin(now / 320) * 3;
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, 30);
    halo.addColorStop(0, 'rgba(255,217,112,0.5)');
    halo.addColorStop(1, 'rgba(255,217,112,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 30, cy - 30, 60, 60);
    ctx.strokeStyle = '#ffd970';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx - 8, cy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 18, cy);
    ctx.moveTo(cx + 12, cy);
    ctx.lineTo(cx + 12, cy + 8);
    ctx.moveTo(cx + 18, cy);
    ctx.lineTo(cx + 18, cy + 10);
    ctx.stroke();
  }

  drawFlask(world, flask, now) {
    if (!world.explored[flask.y * world.map.width + flask.x]) return;
    const ctx = this.ctx;
    const { x, y } = this.tileToScreen(flask.x, flask.y);
    const cx = x + TILE / 2;
    const cy = y + TILE / 2 + Math.sin(now / 380 + flask.x) * 2;
    ctx.fillStyle = 'rgba(255,150,60,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    roundRect(ctx, cx - 7, cy - 4, 14, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#c96a1e';
    ctx.fillRect(cx - 3, cy - 11, 6, 8);
    ctx.fillStyle = '#ffe1b0';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlayer(world, now) {
    const ctx = this.ctx;
    const { x, y } = this.tileToScreen(world.player.drawX, world.player.drawY);
    const cx = x + TILE / 2;
    const bob = world.player.moveT < 1 ? Math.abs(Math.sin(world.player.moveT * Math.PI)) * 4 : 0;
    const cy = y + TILE / 2 - bob;
    // Cloak
    ctx.fillStyle = '#b8433a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.quadraticCurveTo(cx + 15, cy + 2, cx + 12, cy + 20);
    ctx.lineTo(cx - 12, cy + 20);
    ctx.quadraticCurveTo(cx - 15, cy + 2, cx, cy - 16);
    ctx.fill();
    // Hood and face in lantern light
    ctx.fillStyle = '#8f3129';
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6cfa5';
    ctx.beginPath();
    ctx.arc(cx + world.player.facing * 2, cy - 10, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1c12';
    ctx.beginPath();
    ctx.arc(cx + world.player.facing * 4 - 2.5, cy - 11, 1.4, 0, Math.PI * 2);
    ctx.arc(cx + world.player.facing * 4 + 2.5, cy - 11, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // The lantern itself, swinging a little as you walk
    const swing = Math.sin(now / 240) * (world.player.moveT < 1 ? 4 : 1.5);
    const lx = cx + world.player.facing * 17 + swing;
    const ly = cy + 6;
    ctx.strokeStyle = '#5a4322';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + world.player.facing * 9, cy + 2);
    ctx.lineTo(lx, ly - 9);
    ctx.stroke();
    ctx.fillStyle = '#3a2c14';
    roundRect(ctx, lx - 7, ly - 9, 14, 19, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd970';
    roundRect(ctx, lx - 4.5, ly - 6, 9, 13, 2);
    ctx.fill();
  }

  drawDarkness(world, now) {
    const ctx = this.ctx;
    const { x, y } = this.tileToScreen(world.player.drawX, world.player.drawY);
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    const flicker = 1 + 0.03 * Math.sin(now / 90) + 0.02 * Math.sin(now / 37);
    const radius = world.lanternRadius() * TILE * flicker;
    const dark = ctx.createRadialGradient(cx, cy, radius * 0.32, cx, cy, radius);
    dark.addColorStop(0, 'rgba(4,6,20,0)');
    dark.addColorStop(0.62, 'rgba(4,6,20,0.16)');
    dark.addColorStop(1, 'rgba(3,4,16,0.58)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, HUD_HEIGHT, VIEW_WIDTH, this.viewHeight - HUD_HEIGHT);
    // Warm heart of the light
    const warm = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 0.55);
    warm.addColorStop(0, 'rgba(255,190,90,0.20)');
    warm.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }

  drawHud(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,13,32,0.94)';
    ctx.fillRect(0, 0, VIEW_WIDTH, HUD_HEIGHT);
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(0, HUD_HEIGHT - 2, VIEW_WIDTH, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(`LEVEL ${world.level}`, 22, 41);
    ctx.font = 'bold 21px Georgia, serif';
    const seconds = Math.ceil(world.secondsLeft);
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    ctx.fillStyle = world.secondsLeft < 15 ? PALETTE.danger : PALETTE.parchment;
    ctx.fillText(`TIME ${clock}`, 196, 41);
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(`STEPS ${world.steps}`, 392, 41);
    ctx.fillText(`SCORE ${world.score}`, 588, 41);
    // Key tally: held keys bright, hidden keys dim outlines
    ctx.fillStyle = PALETTE.brass;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('KEYS', 796, 41);
    const totalKeys = world.map.keys.length;
    for (let i = 0; i < totalKeys; i += 1) {
      const held = i < world.player.keysHeld;
      const used = world.map.gates.filter((gate) => gate.open).length;
      ctx.strokeStyle = held ? '#ffd970' : 'rgba(232,184,96,0.35)';
      ctx.lineWidth = 3;
      const kx = 866 + i * 34;
      ctx.beginPath();
      ctx.arc(kx, 33, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(kx + 7, 33);
      ctx.lineTo(kx + 20, 33);
      ctx.stroke();
      if (i < used) {
        ctx.strokeStyle = 'rgba(160,220,160,0.8)';
        ctx.beginPath();
        ctx.moveTo(kx - 6, 44);
        ctx.lineTo(kx - 1, 49);
        ctx.lineTo(kx + 8, 38);
        ctx.stroke();
      }
    }
    // Oil meter
    const oilX = 1010;
    ctx.fillStyle = PALETTE.brass;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('OIL', oilX, 41);
    ctx.strokeStyle = 'rgba(232,184,96,0.7)';
    ctx.lineWidth = 2;
    roundRect(ctx, oilX + 48, 22, 150, 18, 9);
    ctx.stroke();
    const oilWidth = 146 * (world.oil / 100);
    ctx.fillStyle = world.oil < 25 ? PALETTE.danger : '#ff9a3c';
    if (oilWidth > 4) {
      roundRect(ctx, oilX + 50, 24, oilWidth, 14, 7);
      ctx.fill();
    }
  }

  drawExitCompass(world) {
    const ctx = this.ctx;
    const dx = world.map.exit.x - world.player.drawX;
    const dy = world.map.exit.y - world.player.drawY;
    const angle = Math.atan2(dy, dx);
    const cx = VIEW_WIDTH - 60;
    const cy = this.viewHeight - 58;
    ctx.save();
    ctx.fillStyle = 'rgba(16,18,38,0.88)';
    ctx.strokeStyle = 'rgba(232,184,96,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(6, -10);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', cx, cy + 58);
  }

  drawMessage(world) {
    const ctx = this.ctx;
    const alpha = Math.min(1, world.messageT);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'italic 23px Georgia, serif';
    const width = ctx.measureText(world.message).width + 44;
    ctx.fillStyle = 'rgba(10,13,32,0.88)';
    ctx.strokeStyle = 'rgba(232,184,96,0.7)';
    roundRect(ctx, (VIEW_WIDTH - width) / 2, this.viewHeight - 84, width, 46, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.parchment;
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW_WIDTH / 2, this.viewHeight - 54);
    ctx.restore();
  }

  panel(width, height) {
    const ctx = this.ctx;
    const x = (VIEW_WIDTH - width) / 2;
    const y = (this.viewHeight - height) / 2 + 30;
    ctx.fillStyle = 'rgba(8,10,28,0.80)';
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, width, height, 18);
    ctx.fill();
    ctx.stroke();
    return { x, y };
  }

  drawTitle(world, now) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5,7,22,0.22)';
    ctx.fillRect(0, HUD_HEIGHT, VIEW_WIDTH, this.viewHeight - HUD_HEIGHT);
    const { y } = this.panel(720, 430);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 74px Georgia, serif';
    ctx.fillText('LANTERN', VIEW_WIDTH / 2, y + 104);
    ctx.fillText('LABYRINTH', VIEW_WIDTH / 2, y + 182);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '25px Georgia, serif';
    ctx.fillText('Find the brass key · open the locked gate · reach the EXIT', VIEW_WIDTH / 2, y + 238);
    ctx.font = '22px Georgia, serif';
    ctx.fillStyle = '#b9c2e4';
    ctx.fillText('Your lantern lights only a ring of stone — the map fills as you explore.', VIEW_WIDTH / 2, y + 282);
    ctx.fillText('Oil burns down and the clock never stops. Dead ends cost time.', VIEW_WIDTH / 2, y + 316);
    const blink = 0.65 + 0.35 * Math.sin(now / 340);
    ctx.fillStyle = `rgba(255,217,112,${blink})`;
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText('Press ENTER or click to enter the dark', VIEW_WIDTH / 2, y + 376);
    ctx.fillStyle = '#8f9bb8';
    ctx.font = '19px Georgia, serif';
    ctx.fillText('Move: WASD / arrows / click · Dash: hold Shift', VIEW_WIDTH / 2, y + 408);
  }

  drawClear(world) {
    const ctx = this.ctx;
    const { y } = this.panel(620, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText(`LEVEL ${world.level} CLEAR!`, VIEW_WIDTH / 2, y + 92);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '26px Georgia, serif';
    const seconds = Math.round(world.secondsUsed);
    ctx.fillText(`Escaped in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · ${world.steps} steps`, VIEW_WIDTH / 2, y + 152);
    ctx.fillText(`Map explored: ${Math.round(world.exploredFraction() * 100)}%`, VIEW_WIDTH / 2, y + 196);
    ctx.fillText(`Level bonus: +${world.clearBonus}`, VIEW_WIDTH / 2, y + 240);
    ctx.fillStyle = '#ffd970';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(`SCORE ${world.score}`, VIEW_WIDTH / 2, y + 296);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '23px Georgia, serif';
    ctx.fillText(`Press ENTER for level ${world.level + 1} — a bigger maze awaits`, VIEW_WIDTH / 2, y + 342);
  }

  drawDark(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,4,14,0.55)';
    ctx.fillRect(0, HUD_HEIGHT, VIEW_WIDTH, this.viewHeight - HUD_HEIGHT);
    const { y } = this.panel(620, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('THE DARK WINS', VIEW_WIDTH / 2, y + 96);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '26px Georgia, serif';
    ctx.fillText(`Level ${world.level} · ${world.steps} steps · map ${Math.round(world.exploredFraction() * 100)}% explored`, VIEW_WIDTH / 2, y + 158);
    ctx.fillStyle = '#ffd970';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(`SCORE ${world.score}`, VIEW_WIDTH / 2, y + 222);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '23px Georgia, serif';
    ctx.fillText('Press ENTER to relight the lantern and try again', VIEW_WIDTH / 2, y + 292);
  }
}
