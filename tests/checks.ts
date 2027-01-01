import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** Safari reports it as an error when a resize is handled one frame later. Nothing is broken, so it does not count. */
export const failOnErrors = (page: Page) =>
  page.on('pageerror', (e) => { if (!e.message.includes('ResizeObserver loop')) throw e; });

export const problems = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze())
    .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);

/** Scrolls the whole page down and back, and lists every place where the menu moves or is hard to read. */
export const menuProblems = (page: Page, enough = 4.5) =>
  page.evaluate(async (enough) => {
    const header = document.querySelector<HTMLElement>('[data-header]')!;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main section, body > footer'));
    const light = (c: string) => {
      const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => { const x = +v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    // A moving sheet tells the menu its colour, and the menu follows in the next frame.
    const frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const end = document.documentElement.scrollHeight - innerHeight, stops: number[] = [];
    for (let y = 60; y < end; y += 70) stops.push(y);
    const problems: string[] = [];
    for (const y of [...stops, end, ...stops.filter((_, i) => i % 4 === 0).reverse()]) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await frame();
      const bar = header.querySelector('.bar')!.getBoundingClientRect();
      if (Math.round(bar.top) !== 0) problems.push(`${y}: the menu moved to ${bar.top}`);
      const style = getComputedStyle(header), split = header.hasAttribute('data-split');
      // The words at the top of the menu, then at the bottom: two sections can be under it at once.
      for (const at of [bar.top + 1, bar.bottom - 1]) {
        const side = at < parseFloat(header.style.getPropertyValue('--meet')) ? '--above' : '--below';
        const under = sections.findLast((s) => { const r = s.getBoundingClientRect(); return r.top <= at && r.bottom > at; })!;
        const behind = under.querySelector<HTMLElement>('.clearing div')!.style.getPropertyValue('--patch');
        const ink = split ? { 'var(--white)': '255 255 255', 'var(--navy)': '10 30 70' }[header.style.getPropertyValue(side)]! : style.color;
        const [low, high] = [light(ink), light(behind)].sort((a, b) => a - b) as [number, number];
        const ratio = (high + 0.05) / (low + 0.05);
        if (!(ratio >= enough)) problems.push(`${y}: ${ink} on ${behind}, ${ratio.toFixed(1)}`);
      }
    }
    return problems;
  }, enough);
