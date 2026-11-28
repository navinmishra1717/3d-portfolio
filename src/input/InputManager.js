// Centralised input: keyboard, mouse (pointer lock or drag-look), and touch.
// Systems poll this every frame; edge-triggered actions are consumed once.

const MOVE_KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  brake: ['Space'],
  dive: ['ShiftLeft', 'ShiftRight'],
};

class InputManager {
  constructor() {
    this.keys = new Set();
    this.lookDX = 0;
    this.lookDY = 0;
    this.touchMove = { x: 0, y: 0 }; // joystick, -1..1 (y: forward positive)
    this.touchBrake = false;
    this.touchDive = false;
    this.actions = new Set(); // edge-triggered: interact, return, map, mute, panel, help
    this.enabled = true;
    this.attached = false;
    this.dragging = false;
    this.canvas = null;
    this.listeners = new Set();
    this.lastUnlock = -1e9;
  }

  attach(canvas) {
    if (this.attached) this.detach();
    this.canvas = canvas;
    this.attached = true;
    this._down = (e) => this.onKeyDown(e);
    this._up = (e) => this.onKeyUp(e);
    this._blur = () => this.keys.clear();
    this._move = (e) => this.onMouseMove(e);
    this._pdown = (e) => this.onPointerDown(e);
    this._pup = () => (this.dragging = false);
    this._plc = () => {
      if (!document.pointerLockElement) this.lastUnlock = performance.now();
    };
    document.addEventListener('pointerlockchange', this._plc);
    window.addEventListener('keydown', this._down);
    window.addEventListener('keyup', this._up);
    window.addEventListener('blur', this._blur);
    document.addEventListener('mousemove', this._move);
    canvas.addEventListener('pointerdown', this._pdown);
    window.addEventListener('pointerup', this._pup);
  }

  detach() {
    window.removeEventListener('keydown', this._down);
    window.removeEventListener('keyup', this._up);
    window.removeEventListener('blur', this._blur);
    document.removeEventListener('mousemove', this._move);
    this.canvas?.removeEventListener('pointerdown', this._pdown);
    window.removeEventListener('pointerup', this._pup);
    document.removeEventListener('pointerlockchange', this._plc);
    this.attached = false;
  }

  isTypingTarget(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  }

  onKeyDown(e) {
    if (this.isTypingTarget(e)) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'KeyE' || e.code === 'Enter') this.emit('interact');
      if (e.code === 'KeyQ') this.emit('return');
      // Escape first releases pointer lock (browser behaviour); only a second,
      // deliberate press returns to the castle.
      if (e.code === 'Escape' && !document.pointerLockElement && performance.now() - this.lastUnlock > 400) this.emit('return');
      if (e.code === 'KeyC') this.emit('map');
      if (e.code === 'KeyM') this.emit('mute');
      if (e.code === 'Tab') {
        // Tab toggles the room panel only when focus isn't inside the UI.
        if (document.activeElement === document.body || document.activeElement === this.canvas) {
          e.preventDefault();
          this.emit('panel');
        }
      }
      if (e.code === 'KeyH') this.emit('help');
      if (e.code === 'KeyV') this.emit('view');
    }
    this.keys.add(e.code);
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
  }

  onMouseMove(e) {
    if (document.pointerLockElement === this.canvas || this.dragging) {
      // Guard against browser spikes when pointer lock engages.
      const dx = Math.max(-120, Math.min(120, e.movementX || 0));
      const dy = Math.max(-120, Math.min(120, e.movementY || 0));
      this.lookDX += dx;
      this.lookDY += dy;
    }
  }

  onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button === 0) this.dragging = true;
  }

  emit(action) {
    this.actions.add(action);
    this.listeners.forEach((fn) => fn(action));
  }

  /** Subscribe to edge-triggered actions (UI-side). Returns unsubscribe. */
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  consume(action) {
    if (this.actions.has(action)) {
      this.actions.delete(action);
      return true;
    }
    return false;
  }

  clearActions() {
    this.actions.clear();
  }

  pressed(name) {
    return MOVE_KEYS[name].some((k) => this.keys.has(k));
  }

  /** Movement intent in camera space: x = strafe right, y = forward. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.pressed('forward')) y += 1;
    if (this.pressed('back')) y -= 1;
    if (this.pressed('right')) x += 1;
    if (this.pressed('left')) x -= 1;
    x += this.touchMove.x;
    y += this.touchMove.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  takeLook() {
    const out = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0;
    this.lookDY = 0;
    return out;
  }

  addTouchLook(dx, dy) {
    this.lookDX += dx;
    this.lookDY += dy;
  }

  requestPointerLock() {
    if (!this.canvas || document.pointerLockElement === this.canvas) return;
    try {
      const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true });
      // Some browsers reject unadjustedMovement; retry without it.
      if (p && typeof p.catch === 'function') p.catch(() => this.canvas.requestPointerLock?.()?.catch?.(() => {}));
    } catch {
      /* pointer lock unavailable: drag-look still works */
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
}

export const input = new InputManager();
