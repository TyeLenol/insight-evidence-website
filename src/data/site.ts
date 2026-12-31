export const EMAIL = 'insightandevidence@gmail.com';

/**
 * Every address the site links to, in one place.
 *
 * Only the home page exists in this repo so far, so the other pages point at the
 * current website. When a page is built here, change its line to the local path
 * (for example '/solutions') and every menu, button and footer link follows.
 */
const CURRENT_SITE = 'https://insightandevidence.com';

export const LINKS = {
  solutions: `${CURRENT_SITE}/solutions`,
  whoWeServe: `${CURRENT_SITE}/who-we-serve`,
  whyNow: `${CURRENT_SITE}/why-now`,
  insights: `${CURRENT_SITE}/insights`,
  about: `${CURRENT_SITE}/about`,
  partner: `${CURRENT_SITE}/partner`,
  contact: `${CURRENT_SITE}/contact`,
  privacy: `${CURRENT_SITE}/privacy`,
} as const;

export const MAIN_MENU = [
  { label: 'Solutions', href: LINKS.solutions, about: 'How we help you decide before you spend.' },
  { label: 'Who we serve', href: LINKS.whoWeServe, about: 'Healthcare companies and funders.' },
  { label: 'Why now', href: LINKS.whyNow, about: 'Why Africa needs its own evidence.' },
  { label: 'About', href: LINKS.about, about: 'The people behind the work.' },
  { label: 'Partner with us', href: LINKS.partner, about: 'Bring your research or your expertise.' },
  { label: 'Insights', href: LINKS.insights, about: 'Notes on healthcare markets in Africa.' },
] as const;

export const FOOTER_MENU = [
  {
    title: 'Work with us',
    links: [
      { label: 'Solutions', href: LINKS.solutions },
      { label: 'Who we serve', href: LINKS.whoWeServe },
      { label: 'Partner with us', href: LINKS.partner },
    ],
  },
  {
    title: 'Learn more',
    links: [
      { label: 'Why now', href: LINKS.whyNow },
      { label: 'Insights', href: LINKS.insights },
      { label: 'About', href: LINKS.about },
    ],
  },
];
