import { COLOR, DISPLAY, clamp, finePointer, fitCanvas, need, onLayout, pen, reducedMotion, smooth, wideScreen } from './lib';

/**
 * The big "Insight & Evidence" in the footer: loose dots on the left join up into solid letters.
 * It is a still picture. The dots only move away from a mouse.
 */
export function startName(box: HTMLElement) {
  const canvas = need<HTMLCanvasElement>(box, 'canvas');
  const g = pen(canvas);
  const font = (s: number) => `600 ${s}px ${DISPLAY}`;
  const noise = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  let W = 0, H = 0, solid: HTMLCanvasElement | null = null;
  let dots: { x: number; y: number; r: number; amp: boolean }[] = [];
  let mx = -999, my = -999, force = 0, goal = 0, raf = 0;

  function layout() {
    W = box.clientWidth;
    if (!W) return;
    const texts = wideScreen.matches ? ['Insight & Evidence'] : ['Insight &', 'Evidence'];
    const sizeFor = (t: string) => {
      g.font = font(200);
      g.letterSpacing = '-8px';
      return Math.min((200 * W) / (g.measureText(t).width - 8), texts.length > 1 ? 999 : 400);
    };
    const s = Math.min(...texts.map(sizeFor));
    H = Math.round(s * 0.98 * texts.length);
    canvas.style.height = `${H}px`;
    const sharp = fitCanvas(canvas, W, H);

    const layer = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const k = pen(c);
      k.setTransform(sharp, 0, 0, sharp, 0, 0);
      k.font = font(s);
      k.letterSpacing = `${-s * 0.04}px`;
      return [c, k];
    };
    const [textLayer, tk] = layer();
    const [maskLayer, mk] = layer();
    const widths = texts.map((t) => tk.measureText(t).width);
    const total = widths.reduce((a, b) => a + b, 0);

    let run = 0;
    const lines = texts.map((t, i) => {
      const w = widths[i]!, y = s * (0.74 + 0.98 * i), line = { w, y, a: run / total, b: (run + w) / total };
      run += w;
      tk.fillStyle = COLOR.white;
      tk.fillText(t, -s * 0.045, y);
      const amp = t.indexOf('&');
      if (amp >= 0) {
        const before = tk.measureText(t.slice(0, amp)).width, ampWidth = tk.measureText('&').width;
        tk.save();
        tk.beginPath();
        tk.rect(before - s * 0.06, y - s, ampWidth + s * 0.04, s * 1.4);
        tk.clip();
        tk.fillStyle = COLOR.turquoise;
        tk.fillText(t, -s * 0.045, y);
        tk.restore();
      }
      return line;
    });

    const px = tk.getImageData(0, 0, textLayer.width, textLayer.height).data;
    const at = (x: number, y: number) => {
      const i = (Math.round(y * sharp) * textLayer.width + Math.round(x * sharp)) * 4;
      return px[i + 3]! > 120 ? (px[i]! < 120 ? 'amp' : 'letter') : null;
    };
    const step = Math.max(3.1, s / 30);
    let n = 0;
    dots = [];
    for (const l of lines) {
      for (let y = l.y - s * 0.8, row = 0; y < l.y + s * 0.24; y += step * 0.866, row++) {
        for (let x = ((row % 2) * step) / 2; x < W + step; x += step) {
          n++;
          const along = l.a + (l.b - l.a) * clamp(x / Math.max(1, l.w));
          const joined = smooth(clamp((along - 0.22) / 0.2));
          const hit = x < W && y > 0 && y < H ? at(Math.min(W - 1, x), y) : null;
          const z = noise(n);
          if (along < 0.42 && hit) {
            const loose = 1 - smooth(clamp(along / 0.3));
            if (z < loose * 0.14) continue;
            const jump = step * loose * 0.62;
            dots.push({
              x: x + (noise(n + 0.3) - 0.5) * jump,
              y: y + (noise(n + 0.6) - 0.5) * jump,
              r: step * (0.29 + 0.08 * (1 - loose) + (z - 0.5) * 0.1 * loose),
              amp: hit === 'amp',
            });
          }
          if (joined > 0) {
            mk.beginPath();
            mk.arc(x, y, step * (0.3 + 0.5 * joined), 0, 6.2832);
            mk.fill();
          }
        }
      }
    }
    mk.globalCompositeOperation = 'source-in';
    mk.drawImage(textLayer, 0, 0, W, H);
    solid = maskLayer;
    draw();
  }

  function draw() {
    if (!solid) return;
    const reach = Math.min(120, H * 0.8);
    g.clearRect(0, 0, W, H);
    g.drawImage(solid, 0, 0, W, H);
    for (const amp of [false, true]) {
      g.fillStyle = amp ? COLOR.turquoise : COLOR.white;
      g.beginPath();
      for (const p of dots) {
        if (p.amp !== amp) continue;
        let { x, y } = p;
        if (force > 0.01) {
          const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) || 1;
          if (d < reach) {
            const f = (1 - d / reach) ** 2 * 26 * force;
            x += (dx / d) * f;
            y += (dy / d) * f;
          }
        }
        g.moveTo(x + p.r, y);
        g.arc(x, y, p.r, 0, 6.2832);
      }
      g.fill();
    }
  }

  const tick = () => {
    force += (goal - force) * 0.14;
    const moving = Math.abs(goal - force) > 0.005;
    if (!moving) force = goal;
    draw();
    raf = moving ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { raf ||= requestAnimationFrame(tick); };
  box.addEventListener('pointermove', (e) => {
    if (reducedMotion.matches || !finePointer.matches) return;
    const b = canvas.getBoundingClientRect();
    mx = e.clientX - b.left;
    my = e.clientY - b.top;
    goal = 1;
    wake();
  });
  box.addEventListener('pointerleave', () => { goal = 0; wake(); });

  onLayout(box, [font(100)], layout);
}
