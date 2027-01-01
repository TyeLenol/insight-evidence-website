import { tellBar } from './bar';
import { follow, riser, type Scene } from './follow';
import { all, between, clamp, easeInOut, lerp, need, reducedMotion, wideScreen } from './lib';

type RGB = [number, number, number];
const DEEP: RGB = [6, 20, 47];
const COVERED = 0.55; // how dark a sheet is when the next one has covered it

/** Everything that moves on the Solutions page follows the scroll. With reduced motion, nothing does. */
export function startSolutions(page: HTMLElement) {
  if (reducedMotion.matches) return;
  watchHeights(page);
  follow(page, [...sheets(page), ...risers(page), ...bars(page), ...lines(page), ...steps(page), ...brief(page), ...lastSheet(page)]);
}

/** A sticky block taller than the screen has to scroll to its own end before it holds still. */
function watchHeights(page: HTMLElement) {
  const seen = new ResizeObserver((entries) => entries.forEach(({ target }) => {
    (target as HTMLElement).style.setProperty('--tall', `${(target as HTMLElement).offsetHeight}px`);
  }));
  all(page, '[data-fit]').forEach((el) => seen.observe(el));
}

/** Each sheet shrinks and darkens a little as the next one covers it. */
function sheets(page: HTMLElement): Scene[] {
  const list = all(page, '[data-sheet]');

  // A covered sheet still counts as on screen, so the browser will not scroll to it by itself.
  const goTo = (sheet: HTMLElement) => {
    let top = need(page, '[data-sheets]').getBoundingClientRect().top + scrollY;
    for (const s of list.slice(0, list.indexOf(sheet))) top += s.offsetHeight + parseFloat(getComputedStyle(s).marginBottom);
    scrollTo({ top, behavior: 'instant' });
    return top;
  };
  const covered = (sheet: HTMLElement, el: Element) => {
    const next = list[list.indexOf(sheet) + 1] ?? need(page, '#unsure');
    return next.getBoundingClientRect().top < el.getBoundingClientRect().bottom;
  };
  list.forEach((sheet) => sheet.addEventListener('focusin', (e) => {
    const el = e.target as Element;
    if (!el.matches(':focus-visible') || !covered(sheet, el)) return;
    const top = goTo(sheet);
    const below = el.getBoundingClientRect().bottom - innerHeight + 24;
    if (below > 0) scrollTo({ top: top + below, behavior: 'instant' });
  }));
  all<HTMLAnchorElement>(document, 'a[href*="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const sheet = list.find((s) => a.pathname === location.pathname && a.hash === `#${s.id}`);
    if (!sheet) return;
    e.preventDefault();
    history.pushState(null, '', a.hash);
    goTo(sheet);
    sheet.tabIndex = -1;
    sheet.focus({ preventScroll: true });
  }));

  return list.map((sheet, i) => {
    const face = need(sheet, '[data-face]'), shade = need(sheet, '[data-shade]');
    const color = getComputedStyle(face).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number) as RGB;
    return {
      el: list[i + 1] ?? need(page, '#unsure'),
      at: (box, screen) => clamp(1 - box.top / screen),
      draw: (k) => {
        face.style.transform = k ? `translateY(${k * -3}%) scale(${1 - 0.07 * k})` : 'none';
        face.style.borderRadius = `${Math.min(1, k * 6) * 28}px`;
        shade.style.opacity = `${k * COVERED}`;
        tellBar(sheet, color.map((c, n) => Math.round(lerp(c, DEEP[n]!, k * COVERED))) as RGB);
      },
    };
  });
}

/** The giant words rise letter by letter as their section arrives. */
function risers(page: HTMLElement): Scene[] {
  return all(page, '[data-rise]').map((el) => {
    const sheet = el.closest('[data-sheet]');
    return {
      el: sheet ?? el,
      soft: true,
      at: (box, screen) => (sheet ? between(-box.top / screen, -0.8, -0.02) : between(-box.top / screen, -0.95, -0.3)),
      draw: riser(el),
    };
  });
}

/** The forecast bars grow, and their words ride on top of them. */
function bars(page: HTMLElement): Scene[] {
  const list = all(page, '[data-bar]'), captions = all(page, '[data-caption]');
  return [{
    el: list[0]!.closest('[data-sheet]')!,
    soft: true,
    at: (box, screen) => between(-box.top / screen, -0.75, 0),
    draw: (k) => {
      const heights = list.map((bar) => bar.offsetHeight);
      list.forEach((bar, i) => {
        const up = easeInOut(between(k, i * 0.25, 0.75 + i * 0.25));
        bar.style.transform = `scaleY(${up})`;
        captions[i]!.style.transform = `translateY(${(1 - up) * heights[i]!}px)`;
      });
    },
  }];
}

function lines(page: HTMLElement): Scene[] {
  return all(page, '[data-line]').map((line) => ({
    el: line.parentElement!,
    soft: true,
    at: (box, screen) => between(-box.top / screen, -1, -0.62),
    draw: (k) => { line.style.transform = `scaleX(${easeInOut(k)})`; },
  }));
}

/**
 * The light runs through each step's big words, then into the message beside them. It moves exactly with
 * the scroll, with no trailing, because people are reading it.
 */
function steps(page: HTMLElement): Scene[] {
  const section = need(page, '[data-steps]');
  const rows = all(section, '[data-step]').map((el) => ({
    el,
    lights: all(el, '[data-light]').map((box) => ({ box, words: box.firstElementChild as HTMLElement, width: box.offsetWidth })),
    rule: need(el, '[data-rule]'),
    detail: need(el, '[data-detail]'),
    lit: 0,
  }));
  type Row = (typeof rows)[number];
  const light = (row: Row, k: number) => {
    row.lit = k;
    const parts = [between(k, 0, 0.52), between(k, 0.48, 1)];
    row.lights.forEach(({ box, words, width }, i) => {
      box.style.transform = `translateX(${(parts[i]! - 1) * 100}%)`;
      words.style.transform = `translateX(${(1 - parts[i]!) * width}px)`;
    });
    row.rule.style.transform = `scaleX(${k})`;
    row.detail.style.opacity = `${0.62 + 0.38 * parts[1]!}`;
  };
  // Widths change when the fonts arrive, so each one is watched and the light is drawn again.
  const widths = new ResizeObserver(() => {
    rows.forEach((row) => row.lights.forEach((l) => { l.width = l.box.offsetWidth; }));
    rows.forEach((row) => light(row, row.lit));
  });
  rows.forEach((row) => row.lights.forEach((l) => widths.observe(l.box)));

  const onComputer: Scene = {
    el: section,
    at: (box, screen) => (wideScreen.matches ? clamp((screen * 0.12 - box.top) / (box.height - screen * 0.96)) : -1),
    draw: (k) => { if (k >= 0) rows.forEach((row, i) => light(row, clamp(k * rows.length - i))); },
  };
  const onPhone = rows.map((row): Scene => ({
    el: row.el,
    at: (box, screen) => (wideScreen.matches ? -1 : between(-box.top / screen, -0.84, -0.46)),
    draw: (k) => { if (k >= 0) light(row, k); },
  }));
  return [onComputer, ...onPhone];
}

/** The sample brief slides up tilted, lands straight, and its facts are marked one by one. */
function brief(page: HTMLElement): Scene[] {
  const section = need(page, '[data-brief]'), sheet = need(section, '[data-page]'), marks = all(section, '[data-mark]');
  const draw = (k: number) => {
    const wide = wideScreen.matches;
    const left = (1 - (wide ? between(k, 0.2, 0.62) : between(k, 0, 0.6))) ** 3;
    sheet.style.transform = left ? `translateY(${left * (wide ? 78 : 26)}vh) rotate(${left * (wide ? 9 : 5)}deg)` : 'none';
    marks.forEach((mark, i) => { mark.style.backgroundSize = `${easeInOut(between(k, 0.56 + i * 0.1, 0.7 + i * 0.1)) * 100}% 100%`; });
  };
  return [
    { el: section, soft: true, at: (box, screen) => (wideScreen.matches ? clamp((screen - box.top) / box.height) : -1), draw: (k) => k >= 0 && draw(k) },
    // The page itself is moving, so the phone measures the words above it.
    { el: sheet.previousElementSibling!, soft: true, at: (box, screen) => (wideScreen.matches ? -1 : between(-box.bottom / screen, -1, -0.1)), draw: (k) => k >= 0 && draw(k) },
  ];
}

/** The last sheet lifts, and the closing question moves down into place from under it. */
function lastSheet(page: HTMLElement): Scene[] {
  const last = need(page, '[data-last]');
  const question = last.nextElementSibling!;
  const waiting = Array.from(question.children).filter((el) => !el.matches('.clearing')) as HTMLElement[];
  const LIFTED = 0.45;
  // The keyboard can reach the closing question while it is still under the sheet, so lift the sheet first.
  question.addEventListener('focusin', (e) => {
    const left = last.getBoundingClientRect().bottom - innerHeight * LIFTED;
    if ((e.target as Element).matches(':focus-visible') && left > 0) scrollBy({ top: left, behavior: 'instant' });
  });
  return [{
    el: last,
    at: (box, screen) => between(-box.bottom / screen, -1.02, -LIFTED),
    draw: (k) => waiting.forEach((el) => { el.style.transform = k === 1 ? 'none' : `translateY(${(k - 1) * 170}px)`; }),
  }];
}
