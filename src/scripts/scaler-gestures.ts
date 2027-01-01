// Swipe shortcuts for the scaler controls. Taps, typing and the arrow keys still do everything,
// so these only add speed.
//  - Vertical flick or drag: one step; up increases.
//  - Slow horizontal drag (when `slide` is given): one step per SLIDE_PX, like a slider.
//  - Tap on the number: type, with the caret at the end.

const AXIS_PX = 8;
const SLIDE_PX = 24;
const FLICK_PX = 24;
const FLICK_SPEED = 0.3; // px per ms

interface Gesture {
  id: number;
  x: number;
  y: number;
  t: number;
  axis: 'x' | 'y' | null;
  typing: boolean;
}

export interface GestureHandlers {
  input: HTMLInputElement;
  flick: (dir: 1 | -1) => void;
  /** Called on every move with the number of whole steps since the drag started. */
  slide?: { start: () => void; move: (ticks: number) => void };
}

export function initGestures(ctrl: HTMLElement, { input, flick, slide }: GestureHandlers) {
  let g: Gesture | null = null;
  let swallowClick = false;

  // A swipe that ends on a button must not also press it.
  ctrl.addEventListener(
    'click',
    (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
  ctrl.addEventListener('keydown', () => (swallowClick = false));

  ctrl.addEventListener('pointerdown', (e) => {
    swallowClick = false;
    if (e.button !== 0 || !e.isPrimary) return;
    // While typing, presses on the number select text as usual.
    if (document.activeElement === input && e.target === input) return;
    const typing = Boolean((e.target as HTMLElement).closest('.typing'));
    // Stops the mouse from focusing the field before we know it's a tap.
    if (typing && e.pointerType === 'mouse') e.preventDefault();
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), axis: null, typing };
  });

  window.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    // The release can get lost (context menu, window switch); never drag without a pressed button.
    if (e.buttons === 0) {
      g = null;
      return;
    }
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.axis) {
      if (Math.hypot(dx, dy) < AXIS_PX) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (document.activeElement === input) input.blur();
      if (g.axis === 'x') slide?.start();
    }
    if (g.axis === 'x') slide?.move(Math.trunc(dx / SLIDE_PX));
  });

  function finish(e: PointerEvent) {
    if (!g || e.pointerId !== g.id) return;
    const current = g;
    g = null;
    if (current.axis) {
      swallowClick = true;
      const dy = e.clientY - current.y;
      const speed = Math.abs(dy) / Math.max(1, performance.now() - current.t);
      if (current.axis === 'y' && e.type === 'pointerup' && (Math.abs(dy) >= FLICK_PX || speed > FLICK_SPEED)) {
        flick(dy < 0 ? 1 : -1);
      }
    } else if (current.typing && e.type === 'pointerup') {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
  ctrl.addEventListener('contextmenu', () => (g = null));
  window.addEventListener('blur', () => (g = null));
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
}

/** Short slide of the number in the direction it changed. */
export function bump(input: HTMLInputElement, dir: number) {
  const box = input.closest<HTMLElement>('.typing');
  if (!box || !dir) return;
  box.style.setProperty('--bump-from', dir > 0 ? '0.5em' : '-0.5em');
  box.classList.remove('bump');
  void box.offsetWidth;
  box.classList.add('bump');
}
