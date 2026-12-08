// The one input layer. Keyboard, mouse and touch all end up here as the same named
// controls, and the game only ever asks this file "is forward held?", never which key.
// Keys are remappable: every key goes through KEYMAP, which is saved in the browser
// (a settings screen to change it comes later). Touch buttons press controls directly
// (see touch.ts), the thumb-stick gives an analogue direction, and dragging looks around.

export type Control =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'run'
  | 'handbrake'
  | 'turnLeft'
  | 'turnRight'
  | 'interact'
  | 'inspect'
  | 'notebook'
  | 'inventory'
  | 'tow'
  | 'tool1'
  | 'tool2'
  | 'tool3'
  | 'tool4'
  | 'tool5'
  | 'menu';

/** What each control is called on a touch screen, where there are no keys to show. */
const TOUCH_LABEL: Partial<Record<Control, string>> = {
  interact: 'Use',
  inspect: 'Look',
  notebook: 'Notes',
  inventory: 'Bag',
  tow: 'Tow',
  run: 'Run',
  handbrake: 'Brake',
  tool1: '1',
  tool2: '2',
  tool3: '3',
  tool4: '4',
  tool5: '5',
};

/** How far the thumb-stick has to go before it counts as a flick (for stepping through menus). */
const FLICK = 0.6;
/** Turning speed for dragging a finger to look, compared with the mouse. */
const TOUCH_LOOK = 1.6;

export const DEFAULT_KEYMAP: Record<Control, string[]> = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA'],
  right: ['KeyD'],
  run: ['ShiftLeft', 'ShiftRight'],
  handbrake: ['Space'],
  turnLeft: ['ArrowLeft'],
  turnRight: ['ArrowRight'],
  interact: ['KeyE'],
  inspect: ['KeyF'],
  notebook: ['Tab'],
  inventory: ['KeyI'],
  tow: ['KeyR'],
  tool1: ['Digit1'],
  tool2: ['Digit2'],
  tool3: ['Digit3'],
  tool4: ['Digit4'],
  tool5: ['Digit5'],
  menu: ['Escape'],
};

const STORAGE_KEY = 'makedo.keymap.v1';

function loadKeymap(): Record<Control, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_KEYMAP, ...JSON.parse(raw) };
  } catch {
    // Storage blocked or broken: use the defaults.
  }
  return { ...DEFAULT_KEYMAP };
}

export class Input {
  keymap = loadKeymap();
  private down = new Set<string>();
  private pressedNow = new Set<string>();
  /** Mouse movement since the last frame, in pixels. */
  mouseDX = 0;
  mouseDY = 0;
  /** Zoom since the last frame: positive is closer (pinch out, or wheel up). */
  zoomDelta = 0;
  locked = false;
  /** True on phones and tablets (or with ?touch in the address, to try it on a PC). */
  touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
  /** On touch screens there's no mouse to capture: the first tap starts the game. */
  started = false;
  /** Controls held or tapped by on-screen buttons. */
  private virtualDown = new Set<Control>();
  private virtualPressed = new Set<Control>();
  /** The thumb-stick, -1 to 1 on each axis (y is forward). */
  private stick = { x: 0, y: 0 };
  private flicked = new Set<Control>();
  /** Toggle instead of hold, for Run on touch (an accessibility setting for keys later). */
  runToggled = false;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      // Stop Tab moving focus and arrows scrolling the page.
      if (this.isBound(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedNow.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());

    canvas.addEventListener('click', () => {
      if (this.touch) return;
      if (!this.locked) canvas.requestPointerLock?.();
    });
    // Drag a finger across the scene to look around.
    const drags = new Map<number, { x: number; y: number }>();
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      this.touch = true;
      drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    let pinch = 0;
    const spread = () => {
      const [a, b] = [...drags.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.addEventListener('pointermove', (e) => {
      const d = drags.get(e.pointerId);
      if (!d) return;
      if (drags.size >= 2) {
        // Two fingers: pinch to zoom, no looking.
        d.x = e.clientX;
        d.y = e.clientY;
        const now = spread();
        if (pinch > 0) this.zoomDelta += (now - pinch) / 150;
        pinch = now;
        return;
      }
      pinch = 0;
      this.mouseDX += (e.clientX - d.x) * TOUCH_LOOK;
      this.mouseDY += (e.clientY - d.y) * TOUCH_LOOK;
      d.x = e.clientX;
      d.y = e.clientY;
    });
    const end = (e: PointerEvent) => {
      drags.delete(e.pointerId);
      pinch = 0;
    };
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomDelta -= e.deltaY / 500;
    }, { passive: false });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
  }

  private isBound(code: string) {
    return Object.values(this.keymap).some((keys) => keys.includes(code));
  }

  /** Playing: the mouse is captured, or (on touch) the first tap has been made. */
  get active() {
    return this.locked || this.started;
  }

  held(c: Control): boolean {
    if (c === 'run' && this.runToggled) return true;
    return this.virtualDown.has(c) || this.keymap[c].some((k) => this.down.has(k));
  }

  /** True once, on the frame the key went down (or the button was tapped, or the stick flicked). */
  pressed(c: Control): boolean {
    return this.virtualPressed.has(c) || this.keymap[c].some((k) => this.pressedNow.has(k));
  }

  /** On-screen buttons: press and hold, then let go. */
  buttonDown(c: Control) {
    if (!this.virtualDown.has(c)) this.virtualPressed.add(c);
    this.virtualDown.add(c);
  }
  buttonUp(c: Control) {
    this.virtualDown.delete(c);
  }

  /** The thumb-stick moved: x is right, y is forward, each -1 to 1. */
  setStick(x: number, y: number) {
    this.stick = { x, y };
    // A flick past the edge counts as one press of that direction (to step through lists).
    const dirs: [Control, boolean][] = [['right', x > FLICK], ['left', x < -FLICK], ['forward', y > FLICK], ['back', y < -FLICK]];
    for (const [c, on] of dirs) {
      if (on && !this.flicked.has(c)) {
        this.flicked.add(c);
        this.virtualPressed.add(c);
      } else if (!on) this.flicked.delete(c);
    }
  }

  /** Which way to go, from the keys or the stick: x right, z forward, each -1 to 1. */
  axis() {
    const x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) + this.stick.x;
    const z = (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0) + this.stick.y;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    return { x: clamp(x), z: clamp(z) };
  }

  /** Call at the end of every frame. */
  endFrame() {
    this.pressedNow.clear();
    this.virtualPressed.clear();
  }

  /** A short label for a control: the first key bound to it, e.g. "E", or a button name on touch. */
  label(c: Control): string {
    if (this.touch && TOUCH_LABEL[c]) return TOUCH_LABEL[c]!;
    const code = this.keymap[c][0] ?? '?';
    return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/(Left|Right)$/, '') || code;
  }

  /** Read and reset the zoom. */
  takeZoom() {
    const z = this.zoomDelta;
    this.zoomDelta = 0;
    return z;
  }

  /** Read and reset the mouse movement. */
  takeMouse() {
    const d = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return d;
  }
}
