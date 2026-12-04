import type { Intent } from './scene';

const LONG_PRESS_MS = 450;
const LONG_PRESS_SLOP = 10;

const KEY_INTENTS: Record<string, Intent> = {
  r: { t: 'ROTATE' },
  c: { t: 'CYCLE' },
  x: { t: 'REMOVE' },
  ' ': { t: 'RESTART' },
  enter: { t: 'RESTART' },
  escape: { t: 'BACK' },
  m: { t: 'MUTE' },
  w: { t: 'ACTION' },
};

/**
 * Translates raw events into named intents. Scenes never see an event object.
 * `toLogical` maps client coordinates into the 1280x720 design space.
 */
export function attachInput(
  canvas: HTMLCanvasElement,
  toLogical: (cx: number, cy: number) => { x: number; y: number },
  emit: (i: Intent) => void,
  gesture: () => void,
): () => void {
  let downAt = 0;
  let downX = 0;
  let downY = 0;
  let down = false;
  let multi = false;

  const onDown = (e: PointerEvent) => {
    gesture();
    canvas.setPointerCapture?.(e.pointerId);
    const p = toLogical(e.clientX, e.clientY);
    down = true;
    downAt = e.timeStamp;
    downX = p.x;
    downY = p.y;
    emit({ t: 'POINTER_DOWN', x: p.x, y: p.y, right: e.button === 2 });
  };

  const onMove = (e: PointerEvent) => {
    const p = toLogical(e.clientX, e.clientY);
    emit({ t: 'POINTER_MOVE', x: p.x, y: p.y, down });
  };

  const onUp = (e: PointerEvent) => {
    const p = toLogical(e.clientX, e.clientY);
    const held = e.timeStamp - downAt;
    const moved = Math.abs(p.x - downX) + Math.abs(p.y - downY);
    down = false;
    if (!multi && held > LONG_PRESS_MS && moved < LONG_PRESS_SLOP) {
      emit({ t: 'POINTER_MOVE', x: p.x, y: p.y, down: false });
      emit({ t: 'REMOVE' });
      return;
    }
    multi = false;
    emit({ t: 'POINTER_UP', x: p.x, y: p.y });
  };

  const onTouch = (e: TouchEvent) => {
    if (e.touches.length >= 2) {
      multi = true;
      emit({ t: 'ROTATE' });
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    gesture();
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '9') {
      e.preventDefault();
      emit({ t: 'SELECT_TRAY', slot: Number(k) - 1 });
      return;
    }
    const intent = KEY_INTENTS[k];
    if (intent) {
      e.preventDefault();
      emit(intent);
    }
  };

  const noMenu = (e: Event) => e.preventDefault();

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('touchstart', onTouch, { passive: true });
  canvas.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', onKey);

  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('touchstart', onTouch);
    canvas.removeEventListener('contextmenu', noMenu);
    window.removeEventListener('keydown', onKey);
  };
}
