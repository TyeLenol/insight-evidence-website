import { expect, test, type Locator, type Page } from '@playwright/test';
import { failOnErrors, menuProblems, problems } from './checks';

/** Puts a section at the top of the screen, then goes on by some screens. Sheets hold still, so their place is added up. */
const goTo = (page: Page, id: string, screens = 0) =>
  page.evaluate(([section, more]) => {
    const el = document.getElementById(section)!;
    let top = el.getBoundingClientRect().top + scrollY;
    if (el.matches('[data-sheet]')) {
      top = el.parentElement!.getBoundingClientRect().top + scrollY;
      for (let s = el.parentElement!.firstElementChild as HTMLElement; s !== el; s = s.nextElementSibling as HTMLElement) {
        top += s.offsetHeight + parseFloat(getComputedStyle(s).marginBottom);
      }
    }
    window.scrollTo({ top: top + more * innerHeight, behavior: 'instant' });
  }, [id, screens] as const);

/** Is this what a person would see and could click there, or is something on top of it? */
const onTop = (what: Locator) =>
  expect.poll(() => what.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  })).toBe(true);
const topOf = (page: Page, id: string) => page.evaluate((s) => Math.round(document.getElementById(s)!.getBoundingClientRect().top) || 0, id);

test.beforeEach(({ page }) => {
  failOnErrors(page);
});

test('the menu stays on screen and readable over every sheet', async ({ page }) => {
  await page.goto('/solutions');
  // A sheet darkens as it is covered. Where the menu changes from navy to white, both are briefly near 4 to 1.
  expect(await menuProblems(page, 3.9)).toEqual([]);
});

test('each sheet holds still while the next one covers it', async ({ page }) => {
  await page.goto('/solutions');
  await goTo(page, 'launch');
  await onTop(page.getByRole('heading', { name: 'What happens to patients after the clinical trial?' }));
  await goTo(page, 'launch', 0.4);
  expect(await topOf(page, 'launch')).toBe(await page.locator('#launch').evaluate((el) => Math.min(0, innerHeight - (el as HTMLElement).offsetHeight)));
  await goTo(page, 'access', 0.02);
  await onTop(page.getByRole('heading', { name: 'Who decides if patients can get it' }));
});

test('the light in the steps is exactly where the scroll is', async ({ page }) => {
  await page.goto('/solutions');
  const lit = () => page.locator('[data-rule]').evaluateAll((els) => els.map((el) => new DOMMatrix(getComputedStyle(el).transform).a));
  await goTo(page, 'steps', -1.2);
  await expect.poll(async () => Math.max(...(await lit()))).toBe(0);
  await page.evaluate(() => {
    const el = document.getElementById('steps')!;
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) * 0.5, behavior: 'instant' });
  });
  // Two frames after the scroll it is already there: nothing trails behind.
  const settled = await page.evaluate(async () => {
    const read = () => Array.from(document.querySelectorAll('[data-rule]'), (el) => getComputedStyle(el).transform).join();
    const frame = () => new Promise((ok) => requestAnimationFrame(ok));
    await frame(); await frame();
    const first = read();
    for (let i = 0; i < 20; i++) await frame();
    return first === read();
  });
  expect(settled).toBe(true);
  const half = await lit();
  expect(half[0]).toBe(1);
  expect(half[0]! + half[1]! + half[2]! + half[3]!).toBeLessThan(4);
  await goTo(page, 'brief', -0.3);
  await expect.poll(lit).toEqual([1, 1, 1, 1]);
});

test('the sample brief lands straight and says it is not client work', async ({ page }) => {
  await page.goto('/solutions');
  await goTo(page, 'brief', 1);
  const brief = page.getByRole('article', { name: 'Sample evidence brief' });
  await expect(brief).toHaveCSS('transform', 'none');
  await expect(brief).toContainText('Sample from public sources. Not client work.');
});

test('the keyboard can go back to a link on a covered sheet', async ({ page }) => {
  await page.goto('/solutions');
  await goTo(page, 'unsure');
  for (const name of ['Talk about access', 'Talk about your launch', 'Talk about your market']) {
    const link = page.getByRole('link', { name });
    await link.focus();
    await onTop(link);
  }
});

test('the keyboard can reach the closing question while it is under the last sheet', async ({ page, browserName }) => {
  await page.goto('/solutions');
  const last = page.getByRole('link', { name: 'Talk about your data' });
  await last.focus();
  // The sheet ends just above the bottom of the screen, so the next link is on screen but underneath it.
  await page.evaluate(() => scrollBy({ top: document.querySelector('[data-last]')!.getBoundingClientRect().bottom - innerHeight + 30, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const next = page.locator('.ask').getByRole('link', { name: 'Start a conversation' });
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab'); // Safari's key for links
  await expect(next).toBeFocused();
  await onTop(next);
  await expect(next).toBeInViewport({ ratio: 1 });
});

test('the three decisions at the top lead to their sheets', async ({ page }, info) => {
  test.skip(info.project.name.includes('phone'), 'the phone goes straight to the sheets');
  await page.goto('/solutions');
  await page.getByRole('link', { name: 'Market access' }).click();
  await onTop(page.getByRole('heading', { name: 'Who decides if patients can get it' }));
  expect(await topOf(page, 'access')).toBe(0);
});

test('the menu and the old addresses lead to the right part of the page', async ({ page }) => {
  await page.goto('/solutions');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Who we serve' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect.poll(() => topOf(page, 'who')).toBe(0);
  for (const [old, id] of [['/partner', 'partner'], ['/who-we-serve', 'who']] as const) {
    await page.goto(old);
    await page.waitForURL(`**/solutions#${id}`);
    await expect.poll(async () => Math.abs(await topOf(page, id))).toBeLessThan(3);
  }
});

test('the closing question is ready when the last sheet lifts', async ({ page }) => {
  await page.goto('/solutions');
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  const ask = page.locator('section', { has: page.getByRole('heading', { name: 'What do you need to know before you act?' }) });
  await expect(ask.getByRole('heading')).toHaveCSS('transform', 'none');
  await ask.getByRole('link', { name: 'Start a conversation' }).click({ trial: true });
});

test('no accessibility problems from top to bottom', async ({ page }) => {
  await page.goto('/solutions');
  await page.waitForTimeout(1800); // the opening words have risen
  expect(await problems(page), 'top').toEqual([]);
  for (const id of ['why', 'entry', 'launch', 'access', 'unsure', 'steps', 'brief', 'trust', 'who', 'partner']) {
    await goTo(page, id);
    await page.waitForTimeout(500);
    expect(await problems(page), id).toEqual([]);
  }
});

test('nothing scrolls sideways or runs off a sheet at any common size', async ({ page }) => {
  await page.goto('/solutions');
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [768, 1024], [821, 600], [1024, 768], [1280, 560], [1366, 650], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `at ${width}px`).toBeLessThanOrEqual(width);
    // Every word of a sheet is between its edges, whatever the screen.
    expect(await page.evaluate((width) => Array.from(document.querySelectorAll<HTMLElement>('[data-sheet]')).filter((s) => {
      const face = s.querySelector<HTMLElement>('[data-face]')!;
      return Array.from(face.querySelectorAll<HTMLElement>('h1, h2, p, a')).some((el) => {
        let top = 0, n: HTMLElement | null = el;
        while (n && n !== face) { top += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
        return top + el.offsetHeight > face.offsetHeight + 1 || el.offsetWidth > width;
      });
    }).map((s) => s.id), width), `at ${width} by ${height}`).toEqual([]);
  }
});

test('with reduced motion nothing holds still, moves or hides', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/solutions');
  await expect(page.locator('#launch')).toHaveCSS('position', 'relative');
  expect(await page.locator('main [style*="transform"], main [data-light]:visible').count()).toBe(0);
  await page.getByRole('heading', { name: 'Trust is part of the evidence.' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'You get the brief.' })).toBeVisible();
  expect(await problems(page)).toEqual([]);
});

test('the page weighs under 500 KB', async ({ page }) => {
  let bytes = 0;
  page.on('response', async (r) => { bytes += (await r.body().catch(() => Buffer.alloc(0))).length; });
  await page.goto('/solutions', { waitUntil: 'networkidle' });
  expect(bytes).toBeLessThan(500_000);
  console.log(`Solutions: ${Math.round(bytes / 1000)} KB`);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every word is there to read', async ({ page }) => {
    await page.goto('/solutions');
    for (const text of ['$40 to $65 billion', 'Talk about access', 'We go through it with you', 'Look closer, but do not invest yet.', 'Funders and development organisations', 'Suggest a study']) {
      await expect(page.getByText(text).first()).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: 'You get the brief.' })).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByRole('heading', { level: 1, name: 'Find out if you’re right before you spend.' })).toBeVisible();
    await page.getByRole('link', { name: 'Start with yours' }).click({ trial: true });
  });
});
