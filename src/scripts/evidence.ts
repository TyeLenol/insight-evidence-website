import { createTimeline } from 'animejs';
import {
  COLOR, DISPLAY, SANS, all, clamp, dotBatch, easeInOut, fitCanvas, letClicksThroughFaded, lerp, need, onLayout, pen,
  reducedMotion, seeded, showOnFocus, whileNear, wideScreen,
} from './lib';
import { makeRipple } from './ripple';

/**
 * From dots to an answer: loose dots form a question mark, sort into five kinds of evidence, lose
 * the weak ones, then settle as the lines of a page. Scrolling drives it.
 */
const ENTER = 360; // the section comes into view
const PINNED = 980; // it reaches the top of the screen
const END = 4600; // it lets go
const REST = [1200, 2350, 3780, 4500]; // the four finished pictures, used when motion is reduced

export function startEvidence(section: HTMLElement) {
  const stage = need(section, '[data-stage]');
  const canvas = need<HTMLCanvasElement>(section, 'canvas');
  const g = pen(canvas);
  const steps = all(section, '[data-step]');
  const kinds = all(section, '[data-kind]');
  const page = need(section, '[data-page]');
  const fact = need(section, '[data-fact]');
  const verdict = need(section, '[data-verdict]');
  const [ask, sort, brief, decide] = steps as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];

  const dot = { shown: 0, question: 0, sorted: 0, weeded: 0, written: 0 };
  const scroll = createTimeline({ id: 'Dots to answer', autoplay: false, defaults: { ease: 'linear' } });
  scroll.add(dot, { id: 'Dots appear', shown: { from: 0, to: 1 }, duration: 150 }, 300);
  scroll.add(dot, { id: 'Dots form the question', question: { from: 0, to: 1 }, duration: 620 }, 360);
  scroll.add(ask, { id: 'Question text in', opacity: { from: 0, to: 1, duration: 180 }, y: { from: 34, to: 0, duration: 300 } }, 720);
  scroll.add(ask, { id: 'Question text out', opacity: { from: 1, to: 0, duration: 140 }, y: { from: 0, to: -30, duration: 200 } }, 1500);
  scroll.add(dot, { id: 'Dots sort', sorted: { from: 0, to: 1 }, duration: 600 }, 1500);
  scroll.add(sort, { id: 'Sorting text in', opacity: { from: 0, to: 1, duration: 180 }, y: { from: 34, to: 0, duration: 300 } }, 1720);
  scroll.add(kinds, { id: 'Labels in', opacity: { from: 0, to: 1 }, duration: 200 }, 1950);
  scroll.add(dot, { id: 'Weak dots fall away', weeded: { from: 0, to: 1 }, duration: 380 }, 2120);
  scroll.add(kinds, { id: 'Labels out', opacity: { from: 1, to: 0 }, duration: 130 }, 2620);
  scroll.add(dot, { id: 'Dots become lines', written: { from: 0, to: 1 }, duration: 500 }, 2660);
  scroll.add(sort, { id: 'Sorting text out', opacity: { from: 1, to: 0, duration: 140 }, y: { from: 0, to: -30, duration: 200 } }, 2680);
  scroll.add(brief, { id: 'Brief text in', opacity: { from: 0, to: 1, duration: 180 }, y: { from: 34, to: 0, duration: 300 } }, 2950);
  scroll.add(page, { id: 'Page in', opacity: { from: 0, to: 1 }, y: { from: 26, to: 0, ease: 'out(3)' }, duration: 280 }, 3120);
  scroll.add(fact, { id: 'Fact marked', backgroundSize: { from: '0% 100%', to: '100% 100%' }, duration: 360, ease: 'inOut(3)' }, 3360);
  scroll.add(brief, { id: 'Brief text out', opacity: { from: 1, to: 0, duration: 140 }, y: { from: 0, to: -30, duration: 200 } }, 3860);
  scroll.add(decide, { id: 'Decision text in', opacity: { from: 0, to: 1, duration: 180 }, y: { from: 34, to: 0, duration: 300 } }, 3980);
  scroll.add(verdict, { id: 'Answer underlined', backgroundSize: { from: '0% 4px', to: '100% 4px' }, duration: 370, ease: 'inOut(3)' }, 3980);
  scroll.add({ id: 'Rest', duration: 250 }, 4350);
  scroll.init();

  const texts = [...steps, page];
  showOnFocus(section, decide, 0.95);
  const ripple = makeRipple(stage, canvas);
  const dots = dotBatch(g);
  const spot: [number, number] = [0, 0];
  type XY = [number, number];
  let W = 0, H = 0, wide = true, pos = -1, drawn = -1;
  let list: { s: number; z: number; a: number; keep: boolean; turquoise: boolean; at: [XY, XY, XY, XY] }[] = [];

  /** Points inside a big question mark, read from the font itself. */
  function questionMark(): XY[] {
    const c = document.createElement('canvas');
    c.width = c.height = 200;
    const q = pen(c);
    q.font = `600 220px ${DISPLAY}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText('?', 100, 108);
    const px = q.getImageData(0, 0, 200, 200).data;
    const on: XY[] = [];
    for (let y = 0; y < 200; y += 2) for (let x = 0; x < 200; x += 2) if (px[(y * 200 + x) * 4 + 3]! > 128) on.push([x - 100, y - 100]);
    return on.length ? on : [[0, 0]];
  }

  function layout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (!W) return;
    wide = wideScreen.matches;
    fitCanvas(canvas, W, H);
    const rnd = seeded(11);
    const cx = wide ? W * 0.735 : W * 0.5;
    const cy = wide ? H * 0.5 : H * 0.3;
    const startY = wide ? H * 0.56 : H * 0.46;

    // five bands of dots, one for each kind of evidence
    const cols = wide ? 60 : 36, deep = 4;
    const dx = wide ? Math.min(9.4, (W * 0.42) / 60) : (W - 56) / 36;
    const gap = wide ? H * 0.125 : H * 0.082;
    const left = wide ? W - cols * dx - W * 0.056 : 28;
    const top = wide ? H * 0.2 : H * 0.115;
    const drop = Math.min(32, gap * 0.48), pitch = Math.min(wide ? 9.4 : 7.6, gap * 0.115);
    kinds.forEach((el, i) => { el.style.left = `${left}px`; el.style.top = `${top + i * gap}px`; });

    // the page
    page.style.width = `${wide ? Math.min(500, W * 0.4) : W - 48}px`;
    const pageX = wide ? cx - page.offsetWidth / 2 : 24;
    // On a phone the page sits between the menu bar and the words. On a short phone it shrinks to fit.
    const room = Math.min(brief.offsetTop, decide.offsetTop) - 16;
    const pageY = wide ? (H - page.offsetHeight) / 2 + 20 : clamp(room - page.offsetHeight, 64, 76);
    const shrink = wide ? 1 : Math.min(1, (room - pageY) / page.offsetHeight);
    page.style.left = `${pageX}px`;
    page.style.top = `${pageY}px`;
    page.style.scale = String(shrink);
    const lineW = (page.offsetWidth - 64) * shrink, lineH = (page.offsetHeight - 64) * shrink;
    const lineX = pageX + (page.offsetWidth - lineW) / 2, lineY = pageY + 32 * shrink;
    const lineLength = [0.95, 0.7, 0.35, 0, 0.6, 0, 1, 0.92, 0.55, 0, 0.9, 0.62];
    const lines = lineLength.flatMap((l, i) => (l ? [i] : []));

    const mark = questionMark();
    const R = wide ? Math.min(H * 0.37, W * 0.36) : H * 0.2;
    const count = 5 * deep * cols;
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    list = order.map((o, i) => {
      const band = Math.floor(o / (deep * cols)), rest = o % (deep * cols), keep = rnd() < 0.66;
      const base = { s: rnd(), z: rnd(), a: rnd() * 6.28, keep, turquoise: rnd() < 0.3 };
      const q = mark[Math.floor(rnd() * mark.length)]!;
      const line = lines[i % lines.length]!;
      return {
        ...base,
        at: [
          [((i + 0.5) / count) * W, startY],
          [cx + (q[0] / 100) * R * 1.1 + rnd() * 3, cy + (q[1] / 100) * R * 1.1 + rnd() * 3],
          [left + ((rest % cols) + 0.5) * dx, top + drop + band * gap + Math.floor(rest / cols) * pitch],
          [lineX + rnd() * lineW * lineLength[line]!, lineY + ((line + 0.5) * lineH) / 12 + (rnd() - 0.5) * 5],
        ],
      };
    });
    drawn = -1;
  }

  function draw(t: number) {
    const calm = reducedMotion.matches;
    const pageIn = Number(page.style.opacity || 0);
    g.clearRect(0, 0, W, H);
    if (!dot.shown || pageIn >= 1) return;
    const stageNo = dot.written > 0 ? 2 : dot.sorted > 0 ? 1 : 0;
    const progress = [dot.question, dot.sorted, dot.written][stageNo]!;
    const strength = dot.shown * (1 - pageIn);
    for (const p of list) {
      const from = p.at[stageNo]!, to = p.at[stageNo + 1]!;
      const l = calm ? Math.round(progress) : easeInOut(clamp(progress * 1.5 - p.s * 0.5));
      const arc = Math.sin(l * Math.PI) * (stageNo === 0 ? 210 : 60) * (p.z - 0.5);
      let x = lerp(from[0], to[0], l) + arc * 0.7;
      let y = lerp(from[1], to[1], l) + arc;
      let alpha = 0.6 + p.z * 0.4;
      const loose = calm ? 0 : stageNo === 0 ? l : stageNo === 1 ? 1 - l : 0;
      x += Math.sin(t * 0.8 + y * 0.02) * 4 * loose;
      y += Math.sin(t * 0.7 + p.a) * 2 * loose;
      if (!p.keep) {
        if (stageNo === 2) continue;
        y += dot.weeded * (8 + p.z * 22);
        alpha *= 1 - dot.weeded;
      }
      ripple.move(x, y, spot);
      dots.add(spot[0], spot[1], (wide ? 2.5 : 2.1) * (0.8 + p.z * 0.35), p.turquoise || (stageNo === 0 && l < 0.3) ? COLOR.turquoise : COLOR.white, alpha * strength);
    }
    dots.flush();
  }

  onLayout(stage, [`600 220px ${DISPLAY}`, `600 17px ${SANS}`], layout);
  const born = performance.now();
  whileNear(section, (now, dt) => {
    if (!W) return;
    const box = section.getBoundingClientRect();
    const calm = reducedMotion.matches;
    ripple.step(dt);
    const goal = box.top > 0 ? lerp(ENTER, PINNED, 1 - box.top / H) : lerp(PINNED, END, clamp(-box.top / (box.height - H)));
    if (pos < 0 || calm || Math.abs(goal - pos) > 3000) pos = goal;
    pos += (goal - pos) * (1 - Math.exp(-dt * 7));
    if (Math.abs(goal - pos) < 0.2) pos = goal;
    const show = calm ? REST.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a)) : pos;
    if (show !== drawn) {
      scroll.seek(show);
      letClicksThroughFaded(texts);
    } else if (calm) return;
    drawn = show;
    draw((now - born) / 1000);
  });
}
