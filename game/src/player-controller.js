// Keyboard and mouse intent: held keys walk tile by tile (the newest key
// wins, so corners feel instant), Shift dashes, and clicking a tile beside
// the lantern-bearer steps that way; farther clicks step toward the click.
// Enter/Space (or a click on a panel) confirms and advances screens.

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyW: { dx: 0, dy: -1 },
  KeyS: { dx: 0, dy: 1 },
  KeyA: { dx: -1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

export class PlayerController {
  constructor(canvas, onConfirm) {
    this.held = []; // direction codes, most recent last
    this.dash = false;
    this.clickStep = null;
    this.onConfirm = onConfirm;
    window.addEventListener('keydown', (event) => this.keyDown(event));
    window.addEventListener('keyup', (event) => this.keyUp(event));
    canvas.addEventListener('pointerdown', (event) => {
      this.clickPoint = { x: event.clientX, y: event.clientY };
      if (this.onCanvasTap) this.onCanvasTap(event.clientX, event.clientY);
    });
  }

  keyDown(event) {
    if (KEY_DIRECTIONS[event.code]) {
      event.preventDefault();
      if (!this.held.includes(event.code)) this.held.push(event.code);
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.dash = true;
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      this.onConfirm();
    }
  }

  keyUp(event) {
    const at = this.held.indexOf(event.code);
    if (at !== -1) this.held.splice(at, 1);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.dash = false;
  }

  /** Queue a one-tile step toward a clicked neighbouring tile. */
  queueStep(dx, dy) {
    this.clickStep = { dx, dy };
  }

  /** The current movement intent for this frame, or null to stand still. */
  intent() {
    if (this.clickStep) {
      const step = this.clickStep;
      this.clickStep = null;
      return { dx: step.dx, dy: step.dy, dash: this.dash };
    }
    const code = this.held[this.held.length - 1];
    if (!code) return null;
    const dir = KEY_DIRECTIONS[code];
    return { dx: dir.dx, dy: dir.dy, dash: this.dash };
  }
}
