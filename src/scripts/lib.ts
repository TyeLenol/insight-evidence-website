import africa from '../data/africa-dots.json';

export const COLOR = {
  navy: '#0A1E46',
  turquoise: '#2AD0C8',
  white: '#FFFFFF',
  mapDot: '#8FA6D6',
  red: '#D7263D',
  green: '#0B8060',
} as const;

export const MAP = africa as { africa: number[]; ghana: number[]; ghanaOutline: [number, number][] };

export const DISPLAY = '"Funnel Display Variable", system-ui, sans-serif';
export const SANS = '"Funnel Sans Variable", system-ui, sans-serif';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far x is between a and b, from 0 to 1. */
export const between = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const query = (q: string) => matchMedia(q);
export const reducedMotion = query('(prefers-reduced-motion: reduce)');
export const wideScreen = query('(min-width: 821px)');
export const finePointer = query('(hover: hover) and (pointer: fine)');

/** The same "random" numbers on every visit, so the drawings never jump between loads. */
export function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function need<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing ${selector}`);
  return el;
}
export const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string) =>
  Array.from(root.querySelectorAll<T>(selector));

export function pen(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('This browser cannot draw on a canvas');
  return g;
}

/*
 * Drawings are as sharp as the screen, up to 2x. If a slow phone cannot keep up with that, all of
 * them drop to 1.25x once, which is a little softer and about twice as fast.
 */
let sharpest = 2;
let slowFrames = 0;
const layouts: (() => void)[] = [];
function watchSpeed(dt: number) {
  if (sharpest < 2) return;
  slowFrames = dt > 0.026 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
  if (slowFrames < 30) return;
  sharpest = 1.25;
  layouts.forEach((layout) => layout());
}

/** Sets a canvas to the sharpness of the screen. Returns its size and the scale used. */
export function fitCanvas(canvas: HTMLCanvasElement, w: number, h: number) {
  const scale = Math.min(sharpest, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  pen(canvas).setTransform(scale, 0, 0, scale, 0, 0);
  return scale;
}

/** Calls draw once a frame, but only while the element is on screen or about to be. */
export function whileNear(el: Element, draw: (now: number, dt: number) => void) {
  let raf = 0;
  let prev = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    // The page holds still behind an open menu, so the menu moves smoothly.
    if (document.documentElement.hasAttribute('data-menu-open')) return;
    watchSpeed(dt);
    draw(now, dt);
  };
  new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting && !raf) {
        prev = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!entry?.isIntersecting) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { rootMargin: '10% 0px' },
  ).observe(el);
}

/** Runs layout now, on every resize, and again once the fonts it measures have arrived. */
export function onLayout(el: Element, fonts: string[], layout: () => void) {
  layouts.push(layout);
  layout();
  new ResizeObserver(layout).observe(el);
  Promise.all(fonts.map((f) => document.fonts.load(f))).then(layout, () => {});
}

/**
 * Text that takes turns on screen stays readable for screen readers the whole time: it only turns
 * transparent. This stops the transparent parts from catching clicks.
 */
export function letClicksThroughFaded(els: HTMLElement[]) {
  for (const el of els) {
    const events = Number(el.style.opacity || 0) > 0.5 ? 'auto' : 'none';
    if (el.style.pointerEvents !== events) el.style.pointerEvents = events;
  }
}

/** When the keyboard lands on a link that is still transparent, go to the place in the story that shows it. */
export function showOnFocus(section: HTMLElement, el: HTMLElement, part: number, then?: () => void) {
  el.addEventListener('focusin', () => {
    if (Number(getComputedStyle(el).opacity) > 0.9) return;
    const top = section.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (section.offsetHeight - innerHeight) * part, behavior: 'instant' });
    then?.();
  });
}

/**
 * Draws many dots cheaply: dots of the same colour and strength go in one path.
 * Drawing them one by one is what makes older phones stutter.
 */
export function dotBatch(g: CanvasRenderingContext2D) {
  const STEPS = 12;
  const groups = new Map<string, { color: string; alpha: number; xyr: number[] }>();
  return {
    add(x: number, y: number, r: number, color: string, alpha: number) {
      const a = Math.round(clamp(alpha) * STEPS) / STEPS;
      if (!a) return;
      const key = color + a;
      let group = groups.get(key);
      if (!group) groups.set(key, (group = { color, alpha: a, xyr: [] }));
      group.xyr.push(x, y, r);
    },
    flush() {
      for (const { color, alpha, xyr } of groups.values()) {
        if (!xyr.length) continue;
        g.globalAlpha = alpha;
        g.fillStyle = color;
        g.beginPath();
        for (let i = 0; i < xyr.length; i += 3) {
          const x = xyr[i]!, y = xyr[i + 1]!, r = xyr[i + 2]!;
          g.moveTo(x + r, y);
          g.arc(x, y, r, 0, 6.2832);
        }
        g.fill();
        xyr.length = 0;
      }
      g.globalAlpha = 1;
    },
  };
}
