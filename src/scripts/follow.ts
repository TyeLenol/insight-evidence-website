import { clamp } from './lib';

/** One picture that follows the scroll. */
export interface Scene {
  el: Element;
  /** Where the picture is, from the element's place on the screen. 0 to 1, unless draw wants something else. */
  at: (box: DOMRect, screen: number) => number;
  draw: (value: number) => void;
  /** Trail the scroll a little, which looks smooth on a mouse wheel. Never for words people are reading. */
  soft?: boolean;
}

/**
 * Draws scenes as the page scrolls. The page itself always scrolls normally, and nothing runs while it
 * is still. Everything is measured first and drawn after, so the browser lays the page out once a frame.
 */
export function follow(page: Element, scenes: Scene[]) {
  let raf = 0, last = 0;
  let values: (number | null)[] = scenes.map(() => null);

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    raf = 0;
    let moving = false;
    const screen = innerHeight;
    const boxes = scenes.map((s) => s.el.getBoundingClientRect());
    scenes.forEach((s, i) => {
      const box = boxes[i]!, was = values[i]!, want = s.at(box, screen);
      const near = box.bottom > -screen && box.top < screen * 2;
      let value = want;
      if (s.soft && near && was !== null) {
        value = was + (want - was) * (1 - Math.exp(-dt * 11));
        if (Math.abs(want - value) < 0.0004) value = want;
        else moving = true;
      }
      if (value === was) return;
      values[i] = value;
      s.draw(value);
    });
    if (moving) raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  new ResizeObserver(() => {
    values = scenes.map(() => null);
    wake();
  }).observe(page);
}

/** Raises the letters of a <Rising> one after another. Lines that wrap differently are found again after a resize. */
export function riser(box: Element) {
  const words = Array.from(box.querySelectorAll<HTMLElement>('[data-word]'));
  const SPREAD = 0.45, LINE = 0.08;
  let lines: HTMLElement[][] = [];
  new ResizeObserver(() => {
    const byTop = new Map<number, HTMLElement[]>();
    for (const w of words) byTop.set(w.offsetTop, [...(byTop.get(w.offsetTop) ?? []), ...(Array.from(w.children) as HTMLElement[])]);
    lines = [...byTop.values()];
  }).observe(box);
  return (k: number) => {
    const each = 1 - SPREAD - LINE * (lines.length - 1);
    lines.forEach((letters, j) => letters.forEach((letter, i) => {
      const from = (i / letters.length) * SPREAD + j * LINE;
      const up = (1 - clamp((k - from) / each)) ** 3;
      letter.style.transform = up ? `translateY(${up * 118}%)` : 'none';
    }));
  };
}
