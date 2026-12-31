import { createTimeline } from 'animejs';
import { COLOR, MAP, clamp, dotBatch, fitCanvas, lerp, need, onLayout, pen, reducedMotion, seeded, whileNear } from './lib';
import { makeRipple } from './ripple';

/** Ghana is drawn first, fills with dots, then the view pulls back until all of Africa shows. */
export function startGhana(section: HTMLElement) {
  const canvas = need<HTMLCanvasElement>(section, 'canvas');
  const tag = need(section, '[data-tag]');
  const g = pen(canvas);

  const view = { outline: 0, dots: 0, back: 0 };
  const film = createTimeline({ id: 'Ghana to Africa', autoplay: false, defaults: { ease: 'linear' } });
  film.add(view, { id: 'Ghana outline draws', outline: { from: 0, to: 1 }, duration: 1700, ease: 'inOut(3)' }, 0);
  film.add(view, { id: 'Ghana dots fill', dots: { from: 0, to: 1 }, duration: 1650 }, 1200);
  film.add(view, { id: 'Pull back to Africa', back: { from: 0, to: 1 }, duration: 2300, ease: 'inOut(3)' }, 2700);
  film.init();

  const GX = 170, GY = 300; // the middle of Ghana on the map
  const rnd = seeded(5);
  const pairs = (xy: number[]) => Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[i * 2]!, y: xy[i * 2 + 1]! }));
  const ghana = pairs(MAP.ghana).map((p) => ({ ...p, when: rnd(), tone: rnd() }));
  const africa = pairs(MAP.africa).map((p) => ({ ...p, away: Math.hypot(p.x - GX, p.y - GY) / 560, tone: rnd() }));
  const border = MAP.ghanaOutline;
  const borderLength = border.reduce((sum, [x, y], i) => {
    const [nx, ny] = border[(i + 1) % border.length]!;
    return sum + Math.hypot(x - nx, y - ny);
  }, 0);

  const ripple = makeRipple(section, canvas);
  const dots = dotBatch(g);
  const spot: [number, number] = [0, 0];
  let W = 0, H = 0, t = 0, started = false, settled = false;

  onLayout(canvas, [], () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (W) fitCanvas(canvas, W, H);
    settled = false;
  });

  whileNear(section, (_now, dt) => {
    if (!W) return;
    const calm = reducedMotion.matches;
    if (calm && settled) return;
    if (!started && (calm || section.getBoundingClientRect().top < innerHeight * 0.55)) {
      started = true;
      if (calm) film.seek(film.duration);
      else film.play();
    }
    if (started) t += dt;
    settled = calm;
    ripple.step(dt);

    const back = view.back;
    const near = Math.min(W / 64, H / 82), farOut = Math.min(W / 720, H / 745);
    const s = Math.exp(lerp(Math.log(near), Math.log(farOut), back));
    const q = (1 / s - 1 / near) / (1 / farOut - 1 / near);
    const X = lerp(GX, 347, q), Y = lerp(GY, 364, q);
    const px = (x: number) => W / 2 + (x - X) * s;
    const py = (y: number) => H / 2 + (y - Y) * s;
    const trace = () => {
      g.beginPath();
      border.forEach(([x, y], i) => (i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y))));
      g.closePath();
    };

    g.clearRect(0, 0, W, H);
    if (back > 0.4) {
      const r = Math.max(1.5, s * 3.1);
      for (const p of africa) {
        const a = clamp((back - 0.4 - p.away * 0.25) / 0.35);
        if (!a) continue;
        ripple.move(px(p.x), py(p.y), spot);
        dots.add(spot[0], spot[1], r, COLOR.mapDot, a * (0.42 + p.tone * 0.4));
      }
      dots.flush();
    }
    g.globalAlpha = clamp((back - 0.45) / 0.5);
    g.fillStyle = COLOR.turquoise;
    trace();
    g.fill();
    g.globalAlpha = 1;
    for (const p of ghana) {
      const a = clamp((view.dots * 1.65 - p.when * 1.3) / 0.35);
      if (!a) continue;
      const twinkle = calm ? 1 : 0.78 + 0.22 * Math.sin(t * 1.7 + p.tone * 6.28);
      ripple.move(px(p.x), py(p.y), spot);
      dots.add(spot[0], spot[1], (s * 0.42 + 0.5) * (1 + (1 - a) * 1.4), p.tone > 0.72 ? COLOR.white : COLOR.turquoise, a * (0.35 + p.tone * 0.65) * twinkle * (1 - back * 0.8));
    }
    dots.flush();
    g.strokeStyle = COLOR.turquoise;
    g.lineWidth = lerp(3.5, 2, back);
    g.lineJoin = 'round';
    g.setLineDash([borderLength * s * view.outline, borderLength * s]);
    trace();
    g.stroke();
    g.setLineDash([]);

    tag.style.opacity = String(clamp((back - 0.8) / 0.2));
    tag.style.left = `${px(169)}px`;
    tag.style.top = `${py(342)}px`;
  });
}
