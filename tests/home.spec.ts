import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const scrollTo = (page: Page, section: string, part: number) =>
  page.evaluate(([s, p]) => {
    const el = document.querySelector<HTMLElement>(s as string)!;
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - innerHeight) * (p as number), behavior: 'instant' });
  }, [section, part] as const);

/** The story text turns transparent instead of leaving the page, so screen readers always have it. */
const shown = (what: Locator, timeout = 5_000) => expect(what).toHaveCSS('opacity', '1', { timeout });
const faded = (what: Locator, timeout = 5_000) => expect(what).toHaveCSS('opacity', '0', { timeout });

const problems = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze())
    .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e; });
});

test('the budget story plays to the green answer as you scroll', async ({ page }) => {
  await page.goto('/');
  const opening = page.locator('[data-open]'), guess = page.getByText('The money goes on a guess.'), answer = page.locator('[data-answer]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/What if you’re wrong about…/);
  await faded(answer);
  await scrollTo(page, '[data-money]', 0.3);
  await shown(guess, 10_000);
  await faded(opening);
  await scrollTo(page, '[data-money]', 0.98);
  await shown(answer, 15_000);
  await faded(guess);
  await answer.getByRole('link', { name: 'Start a conversation' }).click({ trial: true });
});

test('the menu stays on screen and readable all the way down and back up', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('banner')).toHaveCount(1);
  const bad = await page.evaluate(async () => {
    const header = document.querySelector<HTMLElement>('[data-header]')!;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section, body > footer'));
    const light = (c: string) => {
      const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => { const x = +v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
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
        const under = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= at && r.bottom > at; })!;
        const behind = under.querySelector<HTMLElement>('.clearing div')!.style.getPropertyValue('--patch');
        const ink = split ? { 'var(--white)': '255 255 255', 'var(--navy)': '10 30 70' }[header.style.getPropertyValue(side)]! : style.color;
        const [low, high] = [light(ink), light(behind)].sort((a, b) => a - b) as [number, number];
        const ratio = (high + 0.05) / (low + 0.05);
        if (!(ratio >= 4.5)) problems.push(`${y}: ${ink} on ${behind}, ${ratio.toFixed(1)}`);
      }
    }
    return problems;
  });
  expect(bad).toEqual([]);
});

test('scrolling back up brings the opening back', async ({ page }) => {
  await page.goto('/');
  await scrollTo(page, '[data-money]', 0.3);
  await faded(page.locator('[data-open]'));
  await scrollTo(page, '[data-money]', 0);
  await shown(page.locator('[data-open]'), 8_000);
});

test('tabbing to a link that is not on screen yet brings it on screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-answer] a').focus();
  await shown(page.locator('[data-answer]'), 1_000);
  await page.getByRole('link', { name: 'See what we do' }).focus();
  await shown(page.locator('[data-step]').last(), 3_000);
});

test('the dots end as a sample brief that says it is not client work', async ({ page }) => {
  await page.goto('/');
  await scrollTo(page, '[data-evidence]', 0.95);
  const brief = page.getByRole('article', { name: 'Sample evidence brief' });
  await shown(brief);
  await expect(brief).toContainText('WHO Ghana, 2025');
  await expect(brief).toContainText('Sample from public sources. Not client work.');
  await shown(page.locator('[data-step]').last());
});

test('on a phone, the sample brief never covers the words', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  for (const height of [844, 664, 640]) {
    await page.setViewportSize({ width: height === 640 ? 360 : 390, height });
    await page.goto('/');
    await scrollTo(page, '[data-evidence]', 0.95);
    const heading = page.getByRole('heading', { name: 'You make a decision you can defend.' });
    await shown(page.locator('[data-step]').last());
    const brief = (await page.locator('[data-page]').boundingBox())!;
    expect(brief.y).toBeGreaterThanOrEqual(0);
    expect(brief.y + brief.height).toBeLessThanOrEqual((await heading.boundingBox())!.y);
  }
});

test('choosing a field shows that person', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dr. Richeal Shola Makinde' })).toBeVisible();
  await page.getByRole('button', { name: 'Law.' }).click();
  await expect(page.getByRole('button', { name: 'Law.' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Harold Kwabena Fearon' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dr. Richeal Shola Makinde' })).toBeHidden();
});

test('questions open one at a time, with the keyboard too', async ({ page }) => {
  await page.goto('/');
  const cost = page.locator('summary', { hasText: 'What does it cost?' });
  await cost.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('It depends on the size of the question.')).toBeVisible();
  await page.locator('summary', { hasText: 'How long does it take?' }).click();
  await expect(page.getByText('We agree the timing with you')).toBeVisible();
  await expect(page.getByText('It depends on the size of the question.')).toBeHidden();
});

test('the Menu button changes colour under the mouse, on every background', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'phones have no mouse');
  await page.goto('/');
  const menu = page.locator('[data-open-menu]');
  for (const [section, color] of [['[data-ghana]', 'rgb(42, 208, 200)'], ['#what-changes', 'rgb(10, 119, 116)']] as const) {
    await page.mouse.move(5, 400);
    await page.evaluate((s) => window.scrollTo({ top: document.querySelector<HTMLElement>(s)!.getBoundingClientRect().top + scrollY + 20, behavior: 'instant' }), section);
    await menu.hover();
    await expect(menu).toHaveCSS('color', color);
    await expect(menu.locator('svg')).toHaveCSS('color', color);
  }
  // Turquoise could not be read on the green answer, so there the word is underlined instead.
  await scrollTo(page, '[data-money]', 0.98);
  await menu.hover();
  await expect(menu).toHaveCSS('text-decoration-line', 'underline');
});

test('the menu opens, keeps the keyboard inside and closes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('link', { name: 'Solutions' })).toBeVisible();
  await expect(menu).toHaveCSS('opacity', '1');
  expect(await problems(page)).toEqual([]);
  await expect(menu.getByText('Contact us at:')).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('dialog'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
  await page.getByRole('button', { name: 'Menu' }).click();
  await menu.getByRole('button', { name: 'Close menu' }).click();
  await expect(menu).toBeHidden();
});

test('no accessibility problems at the top, the green answer, the brief and the end', async ({ page }) => {
  await page.goto('/');
  expect(await problems(page)).toEqual([]);
  await scrollTo(page, '[data-money]', 0.98);
  await shown(page.locator('[data-answer]'), 15_000);
  expect(await problems(page)).toEqual([]);
  await scrollTo(page, '[data-evidence]', 1);
  await shown(page.locator('[data-step]').last());
  expect(await problems(page)).toEqual([]);
  await scrollTo(page, 'footer', 1);
  expect(await problems(page)).toEqual([]);
});

test('nothing scrolls sideways at any common width', async ({ page }) => {
  await page.goto('/');
  for (const width of [320, 360, 390, 768, 821, 981, 1024, 1240, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `at ${width}px`).toBeLessThanOrEqual(width);
  }
});

test('with reduced motion the finished pictures show at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await scrollTo(page, '[data-money]', 0.98);
  await shown(page.locator('[data-answer]'), 1_000);
  await scrollTo(page, '[data-ghana]', 0);
  await expect(page.locator('[data-tag]')).toHaveCSS('opacity', '1', { timeout: 1_000 });
});

test('the page weighs under 500 KB', async ({ page }) => {
  let bytes = 0;
  page.on('response', async (r) => { bytes += (await r.body().catch(() => Buffer.alloc(0))).length; });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(bytes).toBeLessThan(500_000);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every word is there to read', async ({ page }) => {
    await page.goto('/');
    for (const text of ['The launch fails.', 'Know first.', 'Here’s how', 'We sort the evidence.', 'Harold Kwabena Fearon', 'Started in Ghana by a doctor.']) {
      await expect(page.getByText(text).first()).toBeVisible();
    }
  });
});
