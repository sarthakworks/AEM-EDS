import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';

/**
 * Returns the footer fragment sections: handed over by <aem-embed> when the footer is embedded
 * into an AEM page, otherwise loaded from /footer (or the page's "footer" metadata).
 * @param {Element} block The footer block element
 * @returns {Promise<Element[]>}
 */
async function getFooterSections(block) {
  const embedded = block.querySelector(':scope > div > div');
  if (embedded && embedded.children.length) return [...embedded.children];

  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta ? new URL(footerMeta, window.location).pathname : '/footer';
  const fragment = await loadFragment(footerPath);
  return fragment ? [...fragment.children] : [];
}

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const sections = await getFooterSections(block);

  // decorate footer DOM
  block.textContent = '';
  const footer = document.createElement('div');
  footer.append(...sections);

  block.append(footer);
}
