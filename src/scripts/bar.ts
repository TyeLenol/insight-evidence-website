/**
 * Keeps the menu readable all the way down the page.
 *
 * There is one menu. Its text is white or navy, whichever stands out more against the section
 * under it. A new section needs nothing extra: its background colour is read from the page.
 * A section whose colour moves, like the draining budget, calls tellBar.
 */
type RGB = [number, number, number];
const WHITE: RGB = [255, 255, 255], NAVY: RGB = [10, 30, 70];
const CLEARING = 1.4; // how far the fade reaches, in menu heights

/** Relative luminance and contrast, as WCAG 2 defines them. */
const luminance = (color: RGB) => {
  const [r, g, b] = color.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};
/** The hover colour links use everywhere else, if the Menu button can be read in it here. */
const TURQUOISE: RGB = [42, 208, 200], TURQUOISE_DARK: RGB = [10, 119, 116];
const hoverOn = (color: RGB) =>
  contrast(color, TURQUOISE) >= 4.5 ? 'turquoise' : contrast(color, TURQUOISE_DARK) >= 4.5 ? 'turquoise-dark' : 'none';
const inkOn = (color: RGB) => (contrast(color, WHITE) >= contrast(color, NAVY) ? 'white' : 'navy');

const colors = new Map<HTMLElement, RGB>();
let refresh = () => {};

/** Tells the menu the colour a moving section has at the top of the screen. */
export function tellBar(section: HTMLElement, color: RGB) {
  if (colors.get(section)?.join() === color.join()) return;
  colors.set(section, color);
  refresh();
}

export function startBar(header: HTMLElement) {
  const bar = header.querySelector<HTMLElement>('.bar')!;
  const sections = Array.from(document.querySelectorAll<HTMLElement>('main section, body > footer'));

  // A soft patch of the section's own colour under the menu. Words and dots fade into it before
  // they reach the menu, and it leaves with its section, so there is no bar to see.
  const patches = sections.map((s) => {
    // A sheet that shrinks has its colour on the part that shrinks.
    const face = s.querySelector<HTMLElement>('[data-face]') ?? s;
    if (!colors.has(s)) colors.set(s, (getComputedStyle(face).backgroundColor.match(/[\d.]+/g) ?? NAVY).slice(0, 3).map(Number) as RGB);
    const cover = document.createElement('div');
    cover.className = 'clearing';
    cover.setAttribute('aria-hidden', 'true');
    const patch = cover.appendChild(document.createElement('div'));
    if (getComputedStyle(face).position === 'static') face.style.position = 'relative';
    face.append(cover);
    return patch;
  });

  let waiting = false, under: number[] = [];
  const update = () => {
    waiting = false;
    const boxes = sections.map((s) => s.getBoundingClientRect());
    const height = bar.offsetHeight, top = bar.getBoundingClientRect().top;
    const at = (y: number) => Math.max(0, boxes.findLastIndex((b) => b.top <= y));
    const first = at(top), last = at(top + height), middle = at(top + height / 2);
    const ink = (i: number) => inkOn(colors.get(sections[i]!)!);

    header.dataset.text = ink(middle);
    header.dataset.hover = hoverOn(colors.get(sections[middle]!)!);
    header.toggleAttribute('data-scrolled', scrollY > 40);
    // Two sections meet under the menu: each letter changes colour exactly where they meet.
    const split = first !== last && ink(first) !== ink(last);
    header.toggleAttribute('data-split', split);
    if (split) {
      const y = boxes[last]!.top - top;
      header.style.setProperty('--above', `var(--${ink(first)})`);
      header.style.setProperty('--below', `var(--${ink(last)})`);
      header.style.setProperty('--meet', `${y}px`);
    }
    // A patch is only there while its section is under the menu.
    for (const i of under) if (i !== first && i !== last) patches[i]!.style.visibility = 'hidden';
    under = [first, last];
    for (const i of new Set(under)) {
      const patch = patches[i]!, box = boxes[i]!;
      patch.style.setProperty('--patch', colors.get(sections[i]!)!.join(' '));
      patch.style.height = `${Math.round(height * CLEARING)}px`;
      // The first story colours the whole screen itself, so it is left alone until it scrolls away.
      patch.style.visibility = i === 0 && box.bottom >= innerHeight - 1 ? 'hidden' : 'visible';
    }
  };
  refresh = () => {
    if (!waiting) requestAnimationFrame(update);
    waiting = true;
  };
  addEventListener('scroll', refresh, { passive: true });
  addEventListener('resize', refresh);
  new ResizeObserver(refresh).observe(bar);
  update();
}
