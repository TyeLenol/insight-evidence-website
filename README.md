# Insight & Evidence website

The public website for Insight & Evidence. It is a static site: [Astro](https://astro.build) builds plain HTML pages, and [Anime.js](https://animejs.com) times the animations.

The home page and the Solutions page are here so far. Links to the other pages go to the current website until those pages are built. The old addresses `/who-we-serve` and `/partner` lead to their sections of Solutions.

## Run it

You need Node 22.12 or newer and pnpm.

```bash
pnpm install
pnpm dev      # the site with the Anime.js editor, at http://localhost:4321
pnpm build    # the finished site, in dist/
pnpm check    # type check
pnpm test     # builds the site, then tests it in Chrome, Firefox and Safari's engine
```

The first time you run the tests, install the browsers with `pnpm exec playwright install --with-deps chromium firefox webkit`. For a quick run in Chrome only, use `pnpm test --project computer --project phone`.

## Where things are

| To change | Go to |
| --- | --- |
| Where a menu, button or footer link goes | `src/data/site.ts` |
| Team names, roles and LinkedIn addresses | `src/data/team.ts` |
| The words in a section | `src/components/home/`, `src/components/solutions/` |
| Colours, fonts and button styles | `src/styles/global.css` |
| How an animation is drawn | `src/scripts/` |
| What moves as you scroll Solutions | `src/scripts/solutions.ts` |
| How the menu words pick their colours | `src/scripts/bar.ts` |
| The full-screen menu | `src/components/Menu.astro` |

## Change the animations

The Solutions page has no timelines: everything on it follows the scroll, in `src/scripts/solutions.ts`.

On the home page, `pnpm dev` opens the Anime.js editor on top of the page. There are four timelines, one for each moving section:

- **Money story**: the budget drains, then the screen turns green. The scroll position decides when each part may start, and the timeline decides how long it takes.
- **Magnifying glass**: 0 to 1000 is the whole scroll through that section.
- **Dots to answer**: 300 to 4600 is the whole scroll through that section.
- **Ghana to Africa**: plays by itself when the map comes into view.

Saving in the editor writes the new numbers back to the files in `src/scripts/`. The editor is never part of the finished site. Run `NO_EDITOR=1 pnpm dev` to see the page without it.

## Rules the site keeps

- Without JavaScript, every word is still on the page.
- With reduced motion turned on, the finished pictures show and nothing moves.
- Text that takes turns on screen stays readable for screen readers the whole time.
- The first visit downloads less than 500 KB.
- Nothing on the site is an invented client, result or figure. The sample brief says it is a sample, and names its source.
