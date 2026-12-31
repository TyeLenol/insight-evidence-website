import { reducedMotion } from './lib';

/**
 * Dots move away from the pointer and a soft wave runs out from it.
 * Call step(dt) once a frame, then move(x, y, out) for each dot.
 */
export function makeRipple(area: HTMLElement, canvas: HTMLCanvasElement) {
  let goalX = 0, goalY = 0, x0 = 0, y0 = 0, on = 0, force = 0, t = 0, first = true;

  const follow = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    goalX = e.clientX - box.left;
    goalY = e.clientY - box.top;
    if (force < 0.02) first = true;
    on = 1;
  };
  const stop = () => { on = 0; };
  const passive = { passive: true };
  area.addEventListener('pointermove', follow, passive);
  area.addEventListener('pointerdown', follow, passive);
  area.addEventListener('pointerleave', stop, passive);
  area.addEventListener('pointercancel', stop, passive);
  area.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(stop, 500); });

  return {
    step(dt: number) {
      if (reducedMotion.matches) { force = 0; return; }
      t += dt;
      if (first) { x0 = goalX; y0 = goalY; first = false; }
      const k = 1 - Math.exp(-dt * 9);
      x0 += (goalX - x0) * k;
      y0 += (goalY - y0) * k;
      force += (on - force) * (1 - Math.exp(-dt * (on ? 7 : 3)));
      if (force < 0.001) force = 0;
    },
    move(x: number, y: number, out: [number, number]) {
      out[0] = x;
      out[1] = y;
      if (!force) return;
      const dx = x - x0, dy = y - y0, d2 = dx * dx + dy * dy;
      if (d2 > 67600) return;
      const d = Math.sqrt(d2) || 1;
      const push = d < 130 ? (1 - d / 130) * 34 : 0;
      const wave = Math.sin(d * 0.055 - t * 7) * 6 * (1 - d / 260);
      const k = ((push + wave) * force) / d;
      out[0] = x + dx * k;
      out[1] = y + dy * k;
    },
  };
}
