/**
 * Keeps the menu bar readable all the way down the page.
 *
 * The bar is solid, so nothing shows through behind its words. It takes the colour of the section
 * under it, and its text turns white or navy, whichever stands out more against that colour.
 * A new section needs nothing extra: its own background colour is read from the page. A section
 * whose colour moves, like the draining budget, calls tellBar.
 */
type RGB = [number, number, number];
const WHITE: RGB = [255, 255, 255], NAVY: RGB = [10, 30, 70];

/** Relative luminance and contrast, as WCAG 2 defines them. */
const luminance = (color: RGB) => {
  const [r, g, b] = color.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

const colors = new Map<HTMLElement, RGB>();
let refresh = () => {};

/** Tells the bar the colour a moving section has at the top of the screen. */
export function tellBar(section: HTMLElement, color: RGB) {
  if (colors.get(section)?.join() === color.join()) return;
  colors.set(section, color);
  refresh();
}

export function startBar(header: HTMLElement) {
  const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section, body > footer'));
  for (const s of sections) {
    if (!colors.has(s)) colors.set(s, (getComputedStyle(s).backgroundColor.match(/[\d.]+/g) ?? NAVY).slice(0, 3).map(Number) as RGB);
  }

  let waiting = false;
  const update = () => {
    waiting = false;
    const tops = sections.map((s) => s.getBoundingClientRect().top);
    const at = (y: number) => sections[Math.max(0, tops.findLastIndex((top) => top <= y))]!;
    const section = at(header.offsetHeight / 2);
    const color = colors.get(section)!;
    const scrolled = scrollY > 40;
    // At the very top nothing has moved under the bar yet, so the opening picture stays whole.
    header.style.setProperty('--bar', scrolled ? `rgb(${color.join()})` : 'transparent');
    header.dataset.text = contrast(color, WHITE) >= contrast(color, NAVY) ? 'white' : 'navy';
    header.toggleAttribute('data-scrolled', scrolled);
  };
  refresh = () => {
    if (!waiting) requestAnimationFrame(update);
    waiting = true;
  };
  addEventListener('scroll', refresh, { passive: true });
  addEventListener('resize', refresh);
  update();
}
