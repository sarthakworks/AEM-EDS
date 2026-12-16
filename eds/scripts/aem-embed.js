/*
 * <aem-embed> web component: renders EDS content (a page, the header or the footer) inside
 * non-EDS pages, here the AEM Publish pages that share the domain with the EDS site.
 *
 * Adapted from https://github.com/adobe/aem-embed (Apache-2.0), see https://www.aem.live/docs/aem-embed
 *   <script type="module" src="/scripts/aem-embed.js"></script>
 *   <aem-embed type="header" url="/nav">fallback content</aem-embed>
 *
 * - Content and code come from the origin of `url` (root-relative = same domain behind the CDN).
 * - Everything renders in a shadow root, so EDS and host page styles cannot leak into each other.
 * - Light-DOM children stay visible (slotted) until the embed has rendered, and remain the
 *   fallback if it fails.
 */

// stop scripts.js from decorating the host page when its decorateMain() is imported below
window.hlx = window.hlx || {};
window.hlx.suppressLoadPage = true;

const CODE_BASE = new URL(import.meta.url).href.replace(/\/scripts\/aem-embed\.js(\?.*)?$/, '');

let libs;

/**
 * Loads aem.js and scripts.js once per page (shared by all embeds). aem.js resets
 * window.hlx.codeBasePath on import, so it is set afterwards to the absolute code base:
 * icons and block assets then resolve against the EDS origin even when the host page lives
 * elsewhere (e.g. AEM Author).
 * @returns {Promise<{aem: Object, scripts: Object}>}
 */
function loadLibs() {
  if (!libs) {
    libs = (async () => {
      const aem = await import(`${CODE_BASE}/scripts/aem.js`);
      const scripts = await import(`${CODE_BASE}/scripts/scripts.js`);
      window.hlx.codeBasePath = CODE_BASE;
      return { aem, scripts };
    })();
  }
  return libs;
}

/** @font-face is ignored inside shadow roots, so fonts are registered on the host document. */
function loadFontsOnce() {
  const href = `${CODE_BASE}/styles/fonts.css`;
  if (document.head.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}

function loadStyles(root, href) {
  if (root.querySelector(`link[href="${href}"]`)) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = resolve;
    link.onerror = resolve;
    root.append(link);
  });
}

class AEMEmbed extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `<style>
      :host { display: block; }
      :host([type="header"]) { min-height: var(--nav-height, 64px); }
    </style><slot></slot>`;
  }

  async connectedCallback() {
    if (this.rendered) return;
    this.rendered = true;
    const type = this.getAttribute('type') || 'main';
    try {
      const url = new URL(this.getAttribute('url'), document.baseURI);
      const plainUrl = new URL(url.pathname.endsWith('/') ? `${url.pathname}index.plain.html` : `${url.pathname}.plain.html`, url);
      const resp = await fetch(plainUrl);
      if (!resp.ok) throw new Error(`${resp.status} for ${plainUrl}`);
      const html = await resp.text();

      const { aem, scripts } = await loadLibs();
      loadFontsOnce();

      // an inner <body> lets the EDS global styles (body, header, footer, main) apply as on EDS
      const body = document.createElement('body');
      const main = document.createElement('main');
      main.innerHTML = html;
      // media are referenced relative to the fragment, e.g. ./media_123.png
      main.querySelectorAll('img[src^="./media_"], source[srcset^="./media_"]').forEach((el) => {
        const attr = el.tagName === 'IMG' ? 'src' : 'srcset';
        el.setAttribute(attr, new URL(el.getAttribute(attr), plainUrl).href);
      });
      scripts.decorateMain(main);
      body.append(main);

      const root = this.shadowRoot;
      await loadStyles(root, `${CODE_BASE}/styles/styles.css`);
      await Promise.all([...main.querySelectorAll('.block')].map((block) => this.loadBlock(block)));
      main.querySelectorAll('.section').forEach((section) => {
        section.dataset.sectionStatus = 'loaded';
        section.style.display = null;
      });

      if (type === 'header' || type === 'footer') {
        const region = document.createElement(type);
        const block = aem.buildBlock(type, '');
        region.append(block);
        // decorate while the cell is empty: wrapTextNodes() would wrap the sections in a <p>
        aem.decorateBlock(block);
        block.querySelector(':scope > div > div').append(...main.children);
        main.replaceWith(region);
        await this.loadBlock(block);
      }

      body.classList.add('appear');
      root.querySelector('slot').replaceWith(body);
    } catch (e) {
      // keep the slotted fallback content
      // eslint-disable-next-line no-console
      console.warn(`aem-embed: could not render ${type}`, e);
    }
  }

  /** Loads a block's CSS into the shadow root and runs its decoration. */
  async loadBlock(block) {
    const { blockName } = block.dataset;
    await loadStyles(this.shadowRoot, `${CODE_BASE}/blocks/${blockName}/${blockName}.css`);
    try {
      const mod = await import(`${CODE_BASE}/blocks/${blockName}/${blockName}.js`);
      if (mod.default) await mod.default(block);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn(`aem-embed: failed to load block ${blockName}`, e);
    }
    block.dataset.blockStatus = 'loaded';
  }
}

if (!customElements.get('aem-embed')) customElements.define('aem-embed', AEMEmbed);

// development aid on the host page: which system rendered each component (on by default; ?sources=off hides)
import(`${CODE_BASE}/scripts/source-labels.js`).then(({ default: showSourceLabels }) => showSourceLabels());

export default AEMEmbed;
