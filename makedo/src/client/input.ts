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
  | 'survey'
  | 'notebook'
  | 'inventory'
  | 'tow'
  | 'menu'
  | 'circuitSource'
  | 'circuitTarget'
  | 'circuitConnect'
  | 'radioTuneDown'
  | 'radioTuneUp'
  | 'radioVolumeDown'
  | 'radioVolumeUp'
  | 'cameraView'
  | 'cameraHistory'
  | 'cameraNext'
  | 'buildMode'
  | 'buildPlace'
  | 'buildDismantle'
  | 'buildRepair'
  | 'buildPartNext'
  | 'buildPartPrevious'
  | 'buildRepairPart'
  | 'buildRemovePart'
  | 'buildReplacePart'
  | 'buildRotateLeft'
  | 'buildRotateRight'
  | 'buildPiece1'
  | 'buildPiece2'
  | 'buildPiece3'
  | 'buildPiece4'
  | 'buildPieceNext';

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
  survey: ['KeyV'],
  notebook: ['Tab'],
  inventory: ['KeyI'],
  tow: ['KeyR'],
  menu: ['Escape'],
  circuitSource: ['KeyQ'],
  circuitTarget: ['KeyG'],
  circuitConnect: ['KeyH'],
  radioTuneDown: ['Minus'],
  radioTuneUp: ['Equal'],
  radioVolumeDown: ['Comma'],
  radioVolumeUp: ['Period'],
  cameraView: ['KeyO'],
  cameraHistory: ['KeyY'],
  cameraNext: ['PageDown'],
  buildMode: ['KeyB'],
  buildPlace: ['KeyP'],
  buildDismantle: ['KeyX'],
  buildRepair: ['KeyU'],
  buildPartNext: ['KeyN'],
  buildPartPrevious: ['KeyM'],
  buildRepairPart: ['KeyL'],
  buildRemovePart: ['KeyK'],
  buildReplacePart: ['KeyJ'],
  buildRotateLeft: ['KeyZ'],
  buildRotateRight: ['KeyC'],
  buildPiece1: ['Digit1'],
  buildPiece2: ['Digit2'],
  buildPiece3: ['Digit3'],
  buildPiece4: ['Digit4'],
  buildPieceNext: ['BracketRight'],
};

const STORAGE_KEY = 'makedo.keymap.v1';

/**
 * Parse browser-stored bindings defensively. Local storage is user-editable and
 * may contain stale or malformed values; never let it break the input loop.
 */
export function parseKeymap(raw: string | null): Record<Control, string[]> {
  if (!raw) return Object.fromEntries(
    Object.entries(DEFAULT_KEYMAP).map(([control, keys]) => [control, [...keys]]),
  ) as Record<Control, string[]>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return parseKeymap(null);
    const stored = parsed as Record<string, unknown>;
    const result = {} as Record<Control, string[]>;
    for (const [control, defaults] of Object.entries(DEFAULT_KEYMAP) as [Control, string[]][]) {
      const candidate = stored[control];
      if (!Array.isArray(candidate)) {
        result[control] = [...defaults];
        continue;
      }
      const valid = [...new Set(candidate.filter((code): code is string =>
        typeof code === 'string' && code.length <= 24 && /^[A-Za-z][A-Za-z0-9]*$/.test(code),
      ))].slice(0, 4);
      result[control] = valid.length ? valid : [...defaults];
    }
    return result;
  } catch {
    return parseKeymap(null);
  }
}

function loadKeymap(): Record<Control, string[]> {
  try {
    return parseKeymap(localStorage.getItem(STORAGE_KEY));
  } catch {
    // Storage blocked or broken: use the defaults.
    return parseKeymap(null);
  }
}

export class Input {
  keymap = loadKeymap();
  private down = new Set<string>();
  private pressedNow = new Set<string>();
  private touchDown = new Set<Control>();
  private touchPressed = new Set<Control>();
  private touchAxes = { x: 0, y: 0 };
  /** Mouse movement since the last frame, in pixels. */
  mouseDX = 0;
  mouseDY = 0;
  locked = false;
  private pendingBinding: Control | null = null;
  private bindingResult: ((success: boolean, message: string) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if (this.pendingBinding) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const control = this.pendingBinding;
        this.pendingBinding = null;
        if (e.code === 'Escape') {
          this.bindingResult?.(false, 'Binding cancelled.');
        } else {
          const result = this.setBinding(control, e.code);
          this.bindingResult?.(result.ok, result.message);
        }
        this.bindingResult = null;
        return;
      }
      // Stop Tab moving focus and arrows scrolling the page.
      if (this.isBound(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedNow.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => {
      this.down.clear();
      this.clearTouch();
      this.mouseDX = 0;
      this.mouseDY = 0;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearTouch();
    });

    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.addEventListener('click', () => {
      if (!this.locked && window.matchMedia('(pointer: fine)').matches) canvas.requestPointerLock?.();
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    let lookPointer: number | undefined;
    let lastTouch = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || lookPointer !== undefined) return;
      lookPointer = e.pointerId;
      lastTouch = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch' || e.pointerId !== lookPointer) return;
      this.mouseDX += e.clientX - lastTouch.x;
      this.mouseDY += e.clientY - lastTouch.y;
      lastTouch = { x: e.clientX, y: e.clientY };
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === lookPointer) lookPointer = undefined;
    };
    canvas.addEventListener('pointerup', endLook);
    canvas.addEventListener('pointercancel', endLook);
  }

  /** Begin capturing one replacement key. Escape cancels without changing the map. */
  captureBinding(control: Control, onResult: (success: boolean, message: string) => void) {
    this.pendingBinding = control;
    this.bindingResult = onResult;
  }

  /** Replace a control's primary key and remove that key from every other action. */
  setBinding(control: Control, code: string): { ok: boolean; message: string } {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(code) || code.length > 24) {
      return { ok: false, message: 'That key cannot be assigned.' };
    }
    if (code === 'Escape' && control !== 'menu') {
      return { ok: false, message: 'Escape is reserved for the pause menu.' };
    }
    const conflict = (Object.entries(this.keymap) as [Control, string[]][])
      .find(([other, keys]) => other !== control && keys.includes(code));
    if (conflict) {
      return { ok: false, message: 'That key is already assigned to ' + conflict[0] + '.' };
    }
    this.keymap[control] = [code];
    this.down.clear();
    this.pressedNow.clear();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.keymap));
      return { ok: true, message: 'Binding saved.' };
    } catch {
      return { ok: true, message: 'Binding applied for this session; browser storage is unavailable.' };
    }
  }

  /** Restore all default keyboard bindings. */
  resetKeymap(): string {
    this.keymap = parseKeymap(null);
    this.down.clear();
    this.pressedNow.clear();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.keymap));
      return 'Default controls restored.';
    } catch {
      return 'Defaults applied for this session; browser storage is unavailable.';
    }
  }

  private isBound(code: string) {
    return Object.values(this.keymap).some((keys) => keys.includes(code));
  }

  held(c: Control): boolean {
    if (this.touchDown.has(c)) return true;
    if (c === 'forward' && this.touchAxes.y < -0.18) return true;
    if (c === 'back' && this.touchAxes.y > 0.18) return true;
    if (c === 'left' && this.touchAxes.x < -0.18) return true;
    if (c === 'right' && this.touchAxes.x > 0.18) return true;
    return this.keymap[c].some((k) => this.down.has(k));
  }

  /** Set the virtual joystick axes (-1..1). */
  setTouchAxes(x: number, y: number) {
    this.touchAxes.x = Math.max(-1, Math.min(1, x));
    this.touchAxes.y = Math.max(-1, Math.min(1, y));
  }

  /** Press/release a touch action using the same action map as the keyboard. */
  setTouchControl(c: Control, active: boolean) {
    if (active && !this.touchDown.has(c)) this.touchPressed.add(c);
    if (active) this.touchDown.add(c);
    else this.touchDown.delete(c);
  }

  clearTouch() {
    this.touchDown.clear();
    this.touchPressed.clear();
    this.touchAxes = { x: 0, y: 0 };
  }

  /** True once, on the frame the key went down. */
  pressed(c: Control): boolean {
    return this.touchPressed.has(c) || this.keymap[c].some((k) => this.pressedNow.has(k));
  }

  /** Call at the end of every frame. */
  endFrame() {
    this.pressedNow.clear();
    this.touchPressed.clear();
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
