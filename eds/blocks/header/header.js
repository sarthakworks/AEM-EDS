import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import getSession from '../../scripts/session.js';

// media query match that indicates mobile/tablet width
const isDesktop = window.matchMedia('(min-width: 900px)');

/**
 * Toggles all nav sections
 * @param {Element} sections The container element
 * @param {Boolean|string} expanded Whether the element should be expanded or collapsed
 */
function toggleAllNavSections(sections, expanded = false) {
  if (!sections) return;
  sections.querySelectorAll('.nav-drop > button').forEach((button) => {
    button.setAttribute('aria-expanded', expanded);
  });
}

/**
 * Toggles the entire nav. The nav may live in a shadow root (when embedded into AEM pages),
 * so the listeners keep a reference to it instead of looking it up in the document.
 * @param {Element} nav The container element
 * @param {Element} navSections The nav sections within the container element
 * @param {*} forceExpanded Optional param to force nav expand behavior when not null
 */
function toggleMenu(nav, navSections, forceExpanded = null) {
  const expanded = forceExpanded !== null ? !forceExpanded : nav.getAttribute('aria-expanded') === 'true';
  const button = nav.querySelector('.nav-hamburger button');
  document.body.style.overflowY = (expanded || isDesktop.matches) ? '' : 'hidden';
  // the desktop nav is always expanded, so aria-expanded only applies to the mobile menu
  if (isDesktop.matches) nav.removeAttribute('aria-expanded');
  else nav.setAttribute('aria-expanded', expanded ? 'false' : 'true');
  toggleAllNavSections(navSections, expanded || isDesktop.matches ? 'false' : 'true');
  button.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');

  if (!nav.closeHandlers) {
    nav.closeHandlers = {
      // collapse the open dropdown (desktop) or the menu (mobile) on escape
      escape: (e) => {
        if (e.code !== 'Escape' || !navSections) return;
        const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
        if (navSectionExpanded && isDesktop.matches) {
          toggleAllNavSections(navSections);
          navSectionExpanded.focus();
        } else if (!isDesktop.matches) {
          toggleMenu(nav, navSections);
          button.focus();
        }
      },
      // collapse when focus leaves the nav
      focusLost: (e) => {
        if (nav.contains(e.relatedTarget) || !navSections) return;
        const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
        if (navSectionExpanded && isDesktop.matches) {
          toggleAllNavSections(navSections, false);
        } else if (!isDesktop.matches) {
          toggleMenu(nav, navSections, false);
        }
      },
    };
  }

  if (!expanded || isDesktop.matches) {
    window.addEventListener('keydown', nav.closeHandlers.escape);
    nav.addEventListener('focusout', nav.closeHandlers.focusLost);
  } else {
    window.removeEventListener('keydown', nav.closeHandlers.escape);
    nav.removeEventListener('focusout', nav.closeHandlers.focusLost);
  }
}

/**
 * Returns the nav fragment sections: handed over by <aem-embed> when the header is embedded
 * into an AEM page, otherwise loaded from /nav (or the page's "nav" metadata).
 * @param {Element} block The header block element
 * @returns {Promise<Element[]>}
 */
async function getNavSections(block) {
  const embedded = block.querySelector(':scope > div > div');
  if (embedded && embedded.children.length) return [...embedded.children];

  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/nav';
  const fragment = await loadFragment(navPath);
  return fragment ? [...fragment.children] : [];
}

/**
 * Private region of the shared header: personalises the account link for signed-in visitors.
 * The header stays cacheable for everyone; the greeting comes from a private, no-store API
 * and the authored "Sign in" link remains the neutral fallback.
 * @param {Element} navTools The tools section of the nav
 */
async function decorateAccountLink(navTools) {
  const link = navTools && [...navTools.querySelectorAll('a[href]')]
    .find((a) => new URL(a.href, window.location).pathname.startsWith('/account'));
  if (!link) return;
  link.classList.add('nav-account');

  const session = await getSession();
  if (!session.authenticated) return;
  link.textContent = session.givenName ? `Hi, ${session.givenName}` : 'My account';
  link.href = session.member ? '/account/members-only.html' : '/account.html';
  link.setAttribute('aria-label', 'Your WKND account');
}

/**
 * loads and decorates the header, mainly the nav
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const sections = await getNavSections(block);

  // decorate nav DOM
  block.textContent = '';
  const nav = document.createElement('nav');
  nav.id = 'nav';
  nav.append(...sections);

  const classes = ['brand', 'sections', 'tools'];
  classes.forEach((c, i) => {
    const section = nav.children[i];
    if (section) section.classList.add(`nav-${c}`);
  });

  const brandLink = nav.querySelector('.nav-brand .button');
  if (brandLink) {
    brandLink.className = '';
    brandLink.closest('.button-wrapper').className = '';
  }

  const navSections = nav.querySelector('.nav-sections');
  if (navSections) {
    navSections.querySelectorAll(':scope .default-content-wrapper > ul > li').forEach((navSection) => {
      const subList = navSection.querySelector(':scope > ul');
      if (!subList) return;
      navSection.classList.add('nav-drop');
      // wrap the dropdown label in a button so it is announced as expandable
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-expanded', false);
      [...navSection.childNodes].forEach((node) => {
        if (node !== subList) button.append(node);
      });
      navSection.prepend(button);
      button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        if (isDesktop.matches) {
          button.focus();
          toggleAllNavSections(navSections);
        }
        button.setAttribute('aria-expanded', !expanded);
      });
    });
  }

  // hamburger for mobile
  const hamburger = document.createElement('div');
  hamburger.classList.add('nav-hamburger');
  hamburger.innerHTML = `<button type="button" aria-controls="nav" aria-label="Open navigation">
      <span class="nav-hamburger-icon"></span>
    </button>`;
  hamburger.addEventListener('click', () => toggleMenu(nav, navSections));
  nav.prepend(hamburger);
  nav.setAttribute('aria-expanded', 'false');
  // prevent mobile nav behavior on window resize
  toggleMenu(nav, navSections, isDesktop.matches);
  isDesktop.addEventListener('change', () => toggleMenu(nav, navSections, isDesktop.matches));

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  block.append(navWrapper);

  // not awaited: the greeting must never delay the header
  decorateAccountLink(nav.querySelector('.nav-tools'));
}
