// Boot and game loop: seed from the URL (default 1), screenshot staging
// when ?shot= is present, otherwise a living run — keyboard, mouse, sound,
// and panels that confirm with Enter or a click.
import { LanternAudio } from './audio.js';
import { stageShot } from './autopilot.js';
import { PlayerController } from './player-controller.js';
import { Renderer } from './renderer.js';
import {
  EVENT_BUMP,
  EVENT_CLEAR,
  EVENT_FLASK,
  EVENT_GATE,
  EVENT_KEY,
  EVENT_STEP,
  EVENT_TIMEOUT,
  SCREEN_CLEAR,
  SCREEN_DARK,
  SCREEN_PLAY,
  SCREEN_TITLE,
  World,
} from './world.js';

const params = new URLSearchParams(window.location.search);
const seed = Math.abs(Math.floor(Number(params.get('seed')))) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = new World(seed);
const renderer = new Renderer(canvas);
const audio = new LanternAudio();

if (shot) stageShot(shot, world);

function confirm() {
  audio.wake();
  if (world.screen === SCREEN_TITLE) {
    world.loadLevel(1);
    world.screen = SCREEN_PLAY;
    world.say('Find the brass key. The EXIT compass points true.');
  } else if (world.screen === SCREEN_CLEAR) {
    world.loadLevel(world.level + 1);
    world.screen = SCREEN_PLAY;
    world.say(`Level ${world.level}: a bigger maze, a tighter clock.`);
  } else if (world.screen === SCREEN_DARK) {
    world.resetRun();
    world.screen = SCREEN_PLAY;
    world.say('The lantern relights. Find the brass key.');
  }
  announce();
}

const controller = new PlayerController(canvas, confirm);
controller.onCanvasTap = (clientX, clientY) => {
  audio.wake();
  if (world.screen !== SCREEN_PLAY) {
    confirm();
    return;
  }
  const tile = renderer.screenToTile(clientX, clientY, world);
  const dx = Math.sign(tile.x - world.player.x);
  const dy = Math.sign(tile.y - world.player.y);
  if (Math.abs(tile.x - world.player.x) + Math.abs(tile.y - world.player.y) === 1) {
    controller.queueStep(dx, dy);
  } else if (dx !== 0 || dy !== 0) {
    // Clicking farther away steps along the dominant axis: mouse-only play.
    if (Math.abs(tile.x - world.player.x) >= Math.abs(tile.y - world.player.y)) {
      controller.queueStep(dx, 0);
    } else {
      controller.queueStep(0, dy);
    }
  }
};

function announce() {
  const seconds = Math.ceil(world.secondsLeft);
  status.textContent =
    `Level ${world.level}. ${seconds} seconds left. ${world.steps} steps. ` +
    `${world.player.keysHeld} keys held, ${world.keysRemaining()} hidden. ` +
    `Oil ${Math.round(world.oil)} percent. Score ${world.score}. ${world.message}`;
}

function playEvents(events) {
  if (events & EVENT_KEY) audio.key();
  else if (events & EVENT_GATE) audio.gate();
  else if (events & EVENT_FLASK) audio.flask();
  else if (events & EVENT_CLEAR) audio.clear();
  else if (events & EVENT_TIMEOUT) audio.dark();
  else if (events & EVENT_BUMP) audio.bump();
  else if (events & EVENT_STEP) audio.step();
}

renderer.resize();
window.addEventListener('resize', () => renderer.resize());
announce();

let last = performance.now();
let announceClock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    const events = world.step(dt, controller.intent());
    if (events) {
      playEvents(events);
      announce();
    }
    announceClock += dt;
    if (announceClock > 5) {
      announceClock = 0;
      announce();
    }
  }
  renderer.draw(world, now);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
