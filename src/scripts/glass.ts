import { createTimeline } from 'animejs';
import { DISPLAY, between, clamp, fitCanvas, lerp, need, onLayout, pen, reducedMotion, smooth, whileNear, wideScreen } from './lib';
import { tellBar } from './bar';

/**
 * "Here's how we find out." Scrolling drives all of it: green turns navy, the magnifying glass
 * grows with the text inside it, holds still to be read, then we go through the glass.
 */
const GREEN = [11, 128, 96], NAVY = [10, 30, 70];
const mix = (k: number) => GREEN.map((c, i) => Math.round(lerp(c, NAVY[i]!, k))) as [number, number, number];
type Stops = [number, string][];

export function startGlass(section: HTMLElement) {
  const stage = need(section, '[data-stage]');
  const canvas = need<HTMLCanvasElement>(section, 'canvas');
  const g = pen(canvas);
  const words = need(section, '[data-words]');
  const textBox = need(section, '[data-text]');

  // 1000 is the whole section, from the moment it pins to the moment it lets go.
  const glass = { navy: 0, size: 0, tilt: 0, through: 0 };
  const scroll = createTimeline({ id: 'Magnifying glass', autoplay: false, defaults: { ease: 'linear' } });
  scroll.add(glass, { id: 'Glass grows', size: { from: 0, to: 1 }, duration: 370, ease: 'inOut(3)' }, 0);
  scroll.add(glass, { id: 'Handle turns', tilt: { from: 0, to: 1 }, duration: 750, ease: 'inOut(2)' }, 0);
  scroll.add(glass, { id: 'Green to navy', navy: { from: 0, to: 1 }, duration: 280, ease: 'inOut(2)' }, 40);
  scroll.add(glass, { id: 'Go through the glass', through: { from: 0, to: 1 }, duration: 320 }, 600);
  scroll.add({ id: 'Rest', duration: 80 }, 920);
  scroll.init();

  let W = 0, H = 0, wide = true, R = 0, fit = 1, pos = -1, drawn = -1;

  function layout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (!W) return;
    wide = wideScreen.matches;
    fitCanvas(canvas, W, H);
    R = Math.min(H * 0.36, W * (wide ? 0.32 : 0.445));
    // The furthest corner of the text from the middle of the glass, so the text always fits in it.
    const middle = textBox.offsetHeight / 2;
    const far = Math.max(...Array.from(textBox.children as HTMLCollectionOf<HTMLElement>, (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const zoom = el.getBoundingClientRect().width / el.offsetWidth || 1;
      const half = Math.max(...Array.from(range.getClientRects(), (b) => b.width)) / zoom / 2;
      return Math.max(Math.hypot(half, el.offsetTop - middle + el.offsetHeight * 0.1), Math.hypot(half, el.offsetTop + el.offsetHeight * 0.9 - middle));
    }));
    fit = Math.min(1, (R * 0.9) / far);
    drawn = -1;
  }

  function drawHandle(x: number, y: number, r: number, angle: number) {
    const w = r * 0.17, a = r * 1.075, c = r * 1.3, b = r * 2.5;
    const across = (z: number, stops: Stops) => {
      const l = g.createLinearGradient(0, -z, 0, z);
      stops.forEach(([o, color]) => l.addColorStop(o, color));
      return l;
    };
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    // shadow
    g.fillStyle = 'rgba(4,12,34,.28)';
    g.beginPath(); g.roundRect(c, -w * 0.45, b - c, w * 1.3, w * 0.6); g.fill();
    // metal neck
    g.fillStyle = across(w * 0.36, [[0, '#7F92BC'], [0.28, '#FFFFFF'], [0.55, '#C9D4EC'], [1, '#54678F']]);
    g.beginPath(); g.moveTo(a - r * 0.03, -w * 0.42); g.lineTo(c + 2, -w * 0.3); g.lineTo(c + 2, w * 0.3); g.lineTo(a - r * 0.03, w * 0.42); g.fill();
    // turquoise grip
    g.fillStyle = across(w * 0.56, [[0, '#0D7F7B'], [0.24, '#6FF0E8'], [0.42, '#2AD0C8'], [0.78, '#128C87'], [1, '#07514F']]);
    g.beginPath(); g.moveTo(c + w * 0.2, -w * 0.42);
    g.bezierCurveTo(c + r * 0.4, -w * 0.5, b - r * 0.4, -w * 0.6, b - w * 0.4, -w * 0.52);
    g.quadraticCurveTo(b, -w * 0.5, b, 0); g.quadraticCurveTo(b, w * 0.5, b - w * 0.4, w * 0.52);
    g.bezierCurveTo(b - r * 0.4, w * 0.6, c + r * 0.4, w * 0.5, c + w * 0.2, w * 0.42);
    g.quadraticCurveTo(c, w * 0.4, c, 0); g.quadraticCurveTo(c, -w * 0.4, c + w * 0.2, -w * 0.42);
    g.fill();
    // two metal rings
    g.fillStyle = across(w * 0.5, [[0, '#8EA0C8'], [0.3, '#FFFFFF'], [0.6, '#D5DEF2'], [1, '#5B6E97']]);
    for (const [u, z] of [[c + r * 0.06, 0.47], [b - r * 0.16, 0.57]] as const) {
      g.beginPath(); g.roundRect(u, -w * z, r * 0.035, w * z * 2, 2); g.fill();
    }
    g.restore();
  }

  function drawLens(x: number, y: number, r: number, background: string, clear: number) {
    const rim = r * 0.075;
    const ring = (radius: number, from = 0, to = 6.2832) => { g.beginPath(); g.arc(x, y, radius, from, to); g.stroke(); };
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.clip();
    g.fillStyle = background;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    if (clear > 0) {
      const l = g.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
      l.addColorStop(0, `rgba(120,170,255,${0.24 * clear})`);
      l.addColorStop(0.7, `rgba(90,140,235,${0.13 * clear})`);
      l.addColorStop(1, `rgba(3,10,30,${0.42 * clear})`);
      g.fillStyle = l;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();
    if (r > Math.hypot(W, H)) return;

    const metal = g.createConicGradient(-2.4, x, y);
    const stops: Stops = [[0, '#FFFFFF'], [0.1, '#C4D0EA'], [0.24, '#6E82AE'], [0.4, '#B9C7E4'], [0.5, '#F4F7FF'], [0.62, '#8799C2'], [0.8, '#56699A'], [0.92, '#C4D0EA'], [1, '#FFFFFF']];
    stops.forEach(([o, color]) => metal.addColorStop(o, color));
    g.lineWidth = rim; g.strokeStyle = metal; ring(r + rim * 0.5);
    g.lineWidth = Math.max(1, rim * 0.12);
    g.strokeStyle = 'rgba(6,18,46,.7)'; ring(r);
    g.strokeStyle = 'rgba(255,255,255,.75)'; ring(r + rim * 0.36);
    // light on the glass
    g.lineCap = 'round';
    g.globalAlpha = clear;
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = r * 0.03; ring(r * 0.89, 3.5, 4.25); ring(r * 0.89, 4.38, 4.46);
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = r * 0.018; ring(r * 0.91, 0.45, 1.05);
    g.globalAlpha = 1;
    g.lineCap = 'butt';
  }

  function draw() {
    const { navy, size, tilt, through } = glass;
    const diagonal = Math.hypot(W, H);
    const now = mix(navy);
    const background = `rgb(${now.join()})`;
    tellBar(section, now);
    const grow = lerp(0.36, 1, size);
    const settle = smooth(through);
    const r = R * grow + through ** 3 * diagonal * 1.05;
    const x = W / 2;
    const y = lerp(lerp(H * 0.5, H * (wide ? 0.53 : 0.43), size), H * 0.5, settle);
    g.fillStyle = background;
    g.fillRect(0, 0, W, H);
    if (r < diagonal * 0.9) drawHandle(x, y, r, (wide ? 0.8 : 1.16) + lerp(0.28, -0.1, tilt));
    drawLens(x, y, r, background, 1 - between(through, 0.35, 0.9));
    words.style.transform = `translateY(${y - H / 2}px) scale(${lerp(fit * grow, 1, settle)})`;
  }

  onLayout(stage, [`500 60px ${DISPLAY}`], layout);
  whileNear(section, (_now, dt) => {
    if (!W) return;
    const box = section.getBoundingClientRect();
    // With reduced motion the section is one still screen: the glass at rest, ready to read.
    const goal = reducedMotion.matches ? 0.5 : clamp(-box.top / Math.max(1, box.height - H));
    if (pos < 0 || reducedMotion.matches) pos = goal;
    pos += (goal - pos) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - pos) < 0.0002) pos = goal;
    if (pos === drawn) return;
    drawn = pos;
    scroll.seek(pos * 1000);
    draw();
  });
}
