// A stationary press is either a tap on release or a hold at the configured threshold.
// Each pointer owns its timer so another finger cannot cancel or complete it.
export class TouchPress {
  private presses = new Map<number, { x: number; y: number; at: number; threshold: number; tolerance: number; timer: ReturnType<typeof setTimeout>; marked: boolean; moved: boolean }>();

  constructor(private tap: (x: number, y: number) => void, private hold: (x: number, y: number) => void, private feedback: (id: number, x: number, y: number, state: 'start' | 'hold' | 'end') => void = () => {}) {}

  down(id: number, x: number, y: number, threshold: number, tolerance: number): void {
    this.cancel(id);
    const press = { x, y, at: performance.now(), threshold, tolerance, timer: 0 as unknown as ReturnType<typeof setTimeout>, marked: false, moved: false };
    this.presses.set(id, press);
    this.feedback(id, x, y, 'start');
    press.timer = setTimeout(() => this.mark(id), threshold);
  }

  private mark(id: number): void {
    const p = this.presses.get(id);
    if (!p || p.moved || p.marked) return;
    p.marked = true;
    this.feedback(id, p.x, p.y, 'hold');
    this.hold(p.x, p.y);
  }

  move(id: number, x: number, y: number): void {
    const p = this.presses.get(id);
    if (!p || p.moved || Math.hypot(x - p.x, y - p.y) <= p.tolerance) return;
    p.moved = true;
    clearTimeout(p.timer);
    this.feedback(id, p.x, p.y, 'end');
  }

  up(id: number, x: number, y: number): void {
    this.move(id, x, y);
    const p = this.presses.get(id);
    if (!p) return;
    if (!p.moved && !p.marked) {
      if (performance.now() - p.at >= p.threshold) this.mark(id);
      else this.tap(p.x, p.y);
    }
    this.cancel(id);
  }

  cancel(id: number): void {
    const p = this.presses.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    this.presses.delete(id);
    this.feedback(id, p.x, p.y, 'end');
  }
}

/** A visible contact ring, shared by the world and the joystick side. */
export function touchFeedback(): (id: number, x: number, y: number, state: 'start' | 'hold' | 'end') => void {
  const rings = new Map<number, HTMLElement>();
  return (id, x, y, state) => {
    if (state === 'start') {
      const ring = document.createElement('span');
      ring.className = 'touch-press';
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      document.body.append(ring);
      rings.set(id, ring);
    } else if (state === 'hold') rings.get(id)?.classList.add('held');
    else { rings.get(id)?.remove(); rings.delete(id); }
  };
}
