// Keyboard and mouse. Keys are remappable: every control goes through KEYMAP,
// which is saved in the browser (a settings screen to change it comes later).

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
  | 'menu';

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
  locked = false;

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
      if (!this.locked) canvas.requestPointerLock?.();
    });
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

  held(c: Control): boolean {
    return this.keymap[c].some((k) => this.down.has(k));
  }

  /** True once, on the frame the key went down. */
  pressed(c: Control): boolean {
    return this.keymap[c].some((k) => this.pressedNow.has(k));
  }

  /** Call at the end of every frame. */
  endFrame() {
    this.pressedNow.clear();
  }

  /** A short label for the first key bound to a control, e.g. "E". */
  label(c: Control): string {
    const code = this.keymap[c][0] ?? '?';
    return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/(Left|Right)$/, '') || code;
  }

  /** Read and reset the mouse movement. */
  takeMouse() {
    const d = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return d;
  }
}
