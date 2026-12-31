import { createTimeline } from 'animejs';
import {
  COLOR, DISPLAY, MAP, all, between, clamp, dotBatch, fitCanvas, letClicksThroughFaded, lerp, need, onLayout, pen,
  reducedMotion, seeded, showOnFocus, smooth, whileNear, wideScreen,
} from './lib';
import { tellBar } from './bar';
import { makeRipple } from './ripple';

/**
 * "What if you're wrong about…", then the budget draining away.
 *
 * The scroll position decides WHEN a part may start. Each part then plays at reading speed and
 * waits long enough to be read. Someone who scrolls straight through gets a faster version, so
 * nobody leaves the section before it turns green.
 */
const START_AT = [0.05, 0.19, 0.35, 0.51, 0.67]; // scroll position, 0 to 1, that lets each part begin
const FULLNESS = [1, 0.72, 0.3, 0]; // how full the word "budget" is after each part
const BAR = { navy: [10, 30, 70], red: [215, 38, 61], green: [11, 128, 96] } satisfies Record<string, [number, number, number]>;
const BAR_MIDDLE = 36;
const RED_LEVEL = [0, 0.1, 0.24, 1.04]; // how high the red has risen after each part

export function startMoney(section: HTMLElement) {
  const stage = need(section, '[data-stage]');
  const canvas = need<HTMLCanvasElement>(section, 'canvas');
  const g = pen(canvas);
  const opening = need(section, '[data-open]');
  const heading = need(section, '[data-price-heading]');
  const costs = all(section, '[data-cost]');
  const why = need(section, '[data-why]');
  const answer = need(section, '[data-answer]');
  const [cost1, cost2, cost3] = costs as [HTMLElement, HTMLElement, HTMLElement];

  // What the canvas shows: each part runs from 0 to 1.
  const part = { word: 0, guess: 0, twice: 0, fails: 0, know: 0 };

  const story = createTimeline({ id: 'Money story', autoplay: false, defaults: { ease: 'linear' } });
  story.add(opening, { id: 'Opening out', opacity: { from: 1, to: 0 }, y: { from: 0, to: -30 }, duration: 560 }, 0);
  story.add(part, { id: 'Budget word appears', word: { from: 0, to: 1 }, duration: 2800 }, 0);
  story.add(heading, { id: 'Price heading in', opacity: { from: 0, to: 1 }, duration: 840, ease: 'out(3)' }, 1680);

  story.label('Guess', 3100);
  story.add(part, { id: 'First drain', guess: { from: 0, to: 1 }, duration: 3200 }, 3100);
  story.add(cost1, { id: 'Guess line in', opacity: { from: 0, to: 1 }, y: { from: 20, to: 0 }, duration: 512, ease: 'out(3)' }, 3228);

  story.label('Twice', 7000);
  story.add(part, { id: 'Second drain', twice: { from: 0, to: 1 }, duration: 3200 }, 7000);
  story.add(cost1, { id: 'Guess line out', opacity: { from: 1, to: 0 }, y: { from: 0, to: -12 }, duration: 320 }, 7000);
  story.add(cost2, { id: 'Twice line in', opacity: { from: 0, to: 1 }, y: { from: 20, to: 0 }, duration: 576, ease: 'out(3)' }, 7320);

  story.label('Fails', 11100);
  story.add(part, { id: 'Last drain', fails: { from: 0, to: 1 }, duration: 3400 }, 11100);
  story.add(cost2, { id: 'Twice line out', opacity: { from: 1, to: 0 }, y: { from: 0, to: -12 }, duration: 340 }, 11100);
  story.add(cost3, { id: 'Fails line in', opacity: { from: 0, to: 1 }, y: { from: 20, to: 0 }, duration: 612, ease: 'out(3)' }, 11440);
  story.add(why, { id: 'Why link in', opacity: { from: 0, to: 1 }, duration: 680 }, 13480);

  story.label('Know first', 15500);
  story.add(part, { id: 'Green fills', know: { from: 0, to: 1 }, duration: 3800 }, 15500);
  story.add([heading, cost3, why], { id: 'Price out', opacity: { from: 1, to: 0 }, duration: 380 }, 15500);
  story.add(answer, { id: 'Know first in', opacity: { from: 0, to: 1 }, y: { from: 24, to: 0 }, duration: 988, ease: 'out(3)' }, 17400);
  story.init();

  const texts = [opening, heading, ...costs, why, answer];
  const labels = ['Guess', 'Twice', 'Fails', 'Know first'];
  /** The story may play up to the start of the next part. */
  const limitFor = (parts: number) =>
    parts === 0 ? 0 : parts > labels.length ? story.duration : (story.labels[labels[parts - 1]!] as number);

  const ripple = makeRipple(stage, canvas);
  const dots = dotBatch(g);
  const spot: [number, number] = [0, 0];
  let W = 0, H = 0, wide = true, t = 0;
  let mapDots: { x: number; y: number; ghana: boolean; a: number; b: number }[] = [];
  let ghana: [number, number] = [0, 0];
  let filled: HTMLCanvasElement, outline: HTMLCanvasElement, liquid: HTMLCanvasElement, lg: CanvasRenderingContext2D;
  let baseline = 0, wordTop = 0, wordBottom = 0, boxY = 0, boxH = 0;
  let leaks: [number, number][] = [];
  let still = 0, playhead = 0, speed = 0, lastTop = 0, jump = false;

  const skipAhead = () => { jump = true; };
  showOnFocus(section, opening, 0, skipAhead);
  showOnFocus(section, why, 0.64, skipAhead);
  showOnFocus(section, answer, 0.98, skipAhead);

  function layout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (!W) return;
    wide = wideScreen.matches;
    const sharp = fitCanvas(canvas, W, H);

    const rnd = seeded(41);
    const scale = wide ? Math.min((H * 0.86) / 745, (W * 0.5) / 720) : Math.min((H * 0.39) / 745, (W - 40) / 720);
    const cx = wide ? W * 0.735 : W / 2;
    const cy = wide ? H * 0.53 : H * 0.285;
    const px = (x: number) => cx + (x - 347) * scale;
    const py = (y: number) => cy + (y - 364) * scale;
    mapDots = [];
    const place = (xy: number[], step: number, isGhana: boolean) => {
      for (let i = 0; i < xy.length; i += step) mapDots.push({ x: px(xy[i]!), y: py(xy[i + 1]!), ghana: isGhana, a: rnd(), b: rnd() });
    };
    place(MAP.africa, 2, false);
    place(MAP.ghana, 20, true);
    ghana = [px(170), py(300)];

    const size = wide ? Math.min(W * 0.165, H * 0.32) : (W - 48) / 3.27;
    const left = wide ? clamp(W * 0.056, 24, 120) - size * 0.04 : 22;
    const line1 = (wide ? (H + 40) / 2 - size * 0.88 : H * 0.15) + size * 0.7;
    baseline = line1 + size * 0.9;
    wordTop = line1 - size * 0.74;
    wordBottom = baseline + size * 0.24;

    // The word's layers are only as tall as the word: full-screen ones are slow on phones.
    boxY = Math.floor(wordTop - 4);
    boxH = Math.ceil(wordBottom + 8 - boxY);
    const layer = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(W * sharp);
      c.height = Math.ceil(boxH * sharp);
      const q = pen(c);
      q.setTransform(sharp, 0, 0, sharp, 0, -boxY * sharp);
      q.font = `500 ${size}px ${DISPLAY}`;
      q.letterSpacing = `${-size * 0.045}px`;
      return [c, q];
    };
    const [fillLayer, fg] = layer();
    const [strokeLayer, sg] = layer();
    [liquid, lg] = layer();
    filled = fillLayer;
    outline = strokeLayer;
    fg.fillStyle = COLOR.white;
    sg.strokeStyle = COLOR.white;
    sg.lineWidth = wide ? 2 : 1.4;
    for (const [word, y] of [['Your', line1], ['budget', baseline]] as const) {
      fg.fillText(word, left, y);
      sg.strokeText(word, left, y);
    }
    const width = fg.measureText('budget').width;
    leaks = [0.07, 0.27, 0.43, 0.62, 0.8, 0.94].map((u, i) => [left + width * u, baseline + (i === 3 ? size * 0.2 : -size * 0.02)]);
    still = 0;
  }

  function flood(c: CanvasRenderingContext2D, color: string | CanvasGradient, y: number, height: number, k: number) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H + 2);
    for (let x = 0; x <= W + 8; x += 8) {
      c.lineTo(x, y + Math.sin(x * 0.011 * k + t * 2.1) * height + Math.sin(x * 0.023 * k - t * 1.5) * height * 0.4);
    }
    c.lineTo(W, H + 2);
    c.fill();
  }

  function drawMap(strength: number, fall: number) {
    const calm = reducedMotion.matches;
    if (!calm) {
      g.strokeStyle = COLOR.turquoise;
      g.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const q = (t * 0.16 + i / 3) % 1;
        g.globalAlpha = (1 - q) * 0.3 * strength;
        g.beginPath();
        g.arc(ghana[0], ghana[1], 12 + q * Math.min(W, H) * 0.7, 0, 6.2832);
        g.stroke();
      }
    }
    const drift = calm ? 0 : 1.4;
    const r = wide ? 2 : 1.4;
    for (const d of mapDots) {
      if (d.y < 72) continue; // keeps the menu's words clear of dots on short screens
      ripple.move(d.x + Math.sin(t * 0.6 + d.a * 6.28) * drift, d.y + Math.cos(t * 0.5 + d.b * 6.28) * drift + fall * 60 * d.a, spot);
      dots.add(spot[0], spot[1], r, d.ghana ? COLOR.turquoise : COLOR.mapDot, (d.ghana ? 1 : 0.4 + d.b * 0.4) * strength);
    }
    dots.flush();
  }

  function draw() {
    const drains = [part.guess, part.twice, part.fails];
    const know = part.know;
    const mapGone = between(part.word, 0, 0.5);
    g.clearRect(0, 0, W, H);
    if (mapGone < 1) drawMap(1 - mapGone, mapGone * mapGone);

    let full = FULLNESS[0]!, red = 0, stir = Math.sin(part.word * Math.PI) * 0.5;
    drains.forEach((p, i) => {
      full = lerp(full, FULLNESS[i + 1]!, smooth(between(p, 0.06, 0.86)));
      red = lerp(red, RED_LEVEL[i + 1]!, smooth(i === 2 ? between(p, 0.16, 0.9) : between(p, 0.06, 0.86)));
      stir = Math.max(stir, Math.sin(between(p, 0.03, 0.95) * Math.PI));
    });
    stir = Math.max(stir, Math.sin(between(know, 0, 0.95) * Math.PI));
    const wave = stir * (wide ? 9 : 5);
    const wordIn = smooth(between(part.word, 0.35, 1));
    const green = smooth(between(know, 0.04, 0.62));
    const redY = H - red * H;
    const greenY = H - green * 1.04 * H;
    tellBar(section, greenY < BAR_MIDDLE ? BAR.green : redY < BAR_MIDDLE ? BAR.red : BAR.navy);

    const running = Math.max(0, ...drains.map((p) => (p > 0 && p < 1 ? Math.min(between(p, 0.04, 0.16), 1 - between(p, 0.74, 0.9)) : 0)));
    if (running > 0 && full > 0) {
      let color: string | CanvasGradient = COLOR.red;
      if (!wide) {
        color = g.createLinearGradient(0, baseline, 0, H * 0.46);
        color.addColorStop(0, COLOR.red);
        color.addColorStop(1, 'rgba(215,38,61,0)');
      }
      g.fillStyle = color;
      leaks.forEach(([x, y], i) => g.fillRect(x, y, (wide ? 3 : 2) * running, Math.max(0, redY - y) * clamp(running * 1.6 - (i % 3) * 0.2) + 8));
    }
    if (red > 0.001 && green < 1) flood(g, COLOR.red, redY, wave, 1);
    if (green > 0) flood(g, COLOR.green, greenY, wave, 1);

    if (wordIn > 0) {
      g.globalAlpha = wordIn * lerp(0.42, 1, between(part.fails, 0.3, 0.9));
      g.drawImage(outline, 0, boxY, W, boxH);
      g.globalAlpha = 1;
      const fillWord = (level: number) => {
        if (level <= 0) return;
        lg.globalCompositeOperation = 'source-over';
        lg.clearRect(0, boxY, W, boxH);
        flood(lg, COLOR.white, lerp(wordBottom + 12, wordTop - 14, level), wave, 1.4);
        lg.globalCompositeOperation = 'destination-in';
        lg.drawImage(filled, 0, boxY, W, boxH);
        g.drawImage(liquid, 0, boxY, W, boxH);
      };
      fillWord(full * wordIn);
      fillWord(smooth(between(know, 0.3, 0.92)));
    }
  }

  onLayout(stage, [`500 200px ${DISPLAY}`], layout);
  whileNear(section, (_now, dt) => {
    if (!W) return;
    const box = section.getBoundingClientRect();
    const scrolled = clamp(-box.top / (box.height - H));
    t += dt;
    ripple.step(dt);

    const limit = limitFor(START_AT.filter((at) => scrolled >= at).length);
    speed = lerp(speed, Math.max(0, (lastTop - box.top) / Math.max(dt, 0.001)), 1 - Math.exp(-dt * 2.2));
    lastTop = box.top;
    const secondsLeft = (story.duration - playhead) / 1000;
    const rate = clamp((secondsLeft * speed) / Math.max(60, box.bottom - H * 0.95), 1, 6);
    const leaving = scrolled >= 1 && box.bottom < H * 0.4;

    const before = playhead;
    if (reducedMotion.matches || leaving || jump) playhead = limit;
    else if (playhead < limit) playhead = Math.min(limit, playhead + dt * 1000 * rate);
    else playhead = Math.max(limit, playhead - dt * 3000);
    jump = false;
    if (playhead !== before) story.seek(playhead);
    letClicksThroughFaded(texts);

    // Nothing left to move: stop drawing until the reader scrolls on.
    if (playhead !== before || (part.word < 0.5 && !reducedMotion.matches)) still = 0;
    else if (++still > 2) return;
    draw();
  });
}
