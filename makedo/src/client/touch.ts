// On-screen controls for phones and tablets. They don't do anything themselves: they
// press controls on the one input layer (input.ts), exactly as keys would.
//
//   left thumb  ─ a thumb-stick that appears wherever you put your thumb (walk / drive;
//                 flick it to step through lists in inspect mode)
//   right thumb ─ Use (hold, like E), Look (inspect), Tow, Run (toggle) or Brake (driving)
//   top right   ─ Bag, Notes and ☰ (pause menu)
//   anywhere else on the scene ─ drag to look around
// The tool bar is tappable too (see main.ts).

import type { Control, Input } from './input';

/** How far the stick knob can travel from its centre, in pixels. */
const STICK_RADIUS = 52;

export class TouchControls {
  private root: HTMLElement;
  private buttons = new Map<string, HTMLElement>();

  constructor(
    private input: Input,
    hud: HTMLElement,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'touch-controls';
    this.root.innerHTML = `
      <div class="stick-zone"><div class="stick-base hidden"><div class="stick-knob"></div></div></div>
      <div class="touch-top">
        <button class="tbtn" data-c="inventory">Bag</button>
        <button class="tbtn" data-c="notebook">Notes</button>
        <button class="tbtn" data-c="menu" aria-label="Menu">&#9776;</button>
      </div>
      <div class="touch-actions">
        <button class="tbtn big" data-c="interact">Use</button>
        <button class="tbtn" data-c="inspect">Look</button>
        <button class="tbtn" data-c="tow">Tow</button>
        <button class="tbtn" data-c="run">Run</button>
        <button class="tbtn" data-c="handbrake">Brake</button>
      </div>
    `;
    hud.appendChild(this.root);

    for (const b of this.root.querySelectorAll<HTMLElement>('[data-c]')) {
      const c = b.dataset.c as Control;
      this.buttons.set(c, b);
      holdable(b, () => {
        if (c === 'run') input.runToggled = !input.runToggled;
        else input.buttonDown(c);
      }, () => input.buttonUp(c));
    }

    // The thumb-stick: it appears under your thumb and follows it.
    const zone = this.root.querySelector('.stick-zone') as HTMLElement;
    const base = this.root.querySelector('.stick-base') as HTMLElement;
    const knob = this.root.querySelector('.stick-knob') as HTMLElement;
    let finger: number | undefined;
    let cx = 0;
    let cy = 0;
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finger !== undefined) return;
      finger = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      cx = e.clientX;
      cy = e.clientY;
      base.style.left = `${cx}px`;
      base.style.top = `${cy}px`;
      base.classList.remove('hidden');
      knob.style.transform = 'translate(-50%, -50%)';
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== finger) return;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > STICK_RADIUS) {
        dx *= STICK_RADIUS / d;
        dy *= STICK_RADIUS / d;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      // A small dead zone in the middle so a resting thumb doesn't creep.
      const dead = (v: number) => (Math.abs(v) < 0.12 ? 0 : v);
      input.setStick(dead(dx / STICK_RADIUS), dead(-dy / STICK_RADIUS));
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId !== finger) return;
      finger = undefined;
      base.classList.add('hidden');
      input.setStick(0, 0);
    };
    zone.addEventListener('pointerup', release);
    zone.addEventListener('pointercancel', release);
  }

  /** Show only the buttons that make sense right now. */
  update(s: { driving: boolean; inspecting: boolean; paused: boolean }) {
    // While paused (or not started) the menu is up, so the controls step out of its way.
    this.root.classList.toggle('hidden', !this.input.touch || s.paused);
    if (!this.input.touch || s.paused) return;
    const show = (c: Control, on: boolean) => this.buttons.get(c)?.classList.toggle('hidden', !on);
    show('run', !s.driving && !s.inspecting);
    show('handbrake', s.driving);
    show('tow', !s.driving && !s.inspecting);
    show('inspect', !s.driving);
    this.buttons.get('run')?.classList.toggle('on', this.input.runToggled);
    this.buttons.get('interact')!.textContent = s.inspecting ? 'Check' : 'Use';
  }
}

/** Press-and-hold behaviour for a button, by finger or mouse, that never scrolls or zooms the page. */
export function holdable(el: HTMLElement, down: () => void, up: () => void) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    el.classList.add('held');
    down();
  });
  const lift = () => {
    if (!el.classList.contains('held')) return;
    el.classList.remove('held');
    up();
  };
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', lift);
  el.addEventListener('lostpointercapture', lift);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
