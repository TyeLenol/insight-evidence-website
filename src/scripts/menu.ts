/**
 * Opens and closes the full-screen menu. The browser's own dialog keeps the keyboard inside it,
 * closes it on Escape and puts the focus back on the button that opened it.
 */
export function startMenu(menu: HTMLDialogElement, opener: HTMLAnchorElement) {
  const root = document.documentElement;

  const open = (e: Event) => {
    e.preventDefault();
    // The logo stays where it was, so only the page behind it seems to change.
    const { top } = document.querySelector('.bar .brand')!.getBoundingClientRect();
    menu.style.setProperty('--top', `${top}px`);
    menu.showModal();
    root.toggleAttribute('data-menu-open', true);
    opener.setAttribute('aria-expanded', 'true');
  };

  opener.setAttribute('role', 'button');
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('aria-expanded', 'false');
  opener.addEventListener('click', open);
  opener.addEventListener('keydown', (e) => e.key === ' ' && open(e));

  menu.addEventListener('click', (e) => (e.target as Element).closest('a, [data-close-menu]') && menu.close());
  menu.addEventListener('close', () => {
    root.removeAttribute('data-menu-open');
    opener.setAttribute('aria-expanded', 'false');
  });
}
