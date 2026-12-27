import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { isPlaceholder } from './src/lib/links.ts';
import { cssOf, decodeLook, isLight, PLAIN, VERSIONS, type Look } from './src/lib/look.ts';
import { site } from './src/site.config.ts';

/** The colours of every version, so the page can be painted before its script has loaded. */
const headLooks = () => {
  const css = (look: Look) => ({ ...cssOf(look), kind: isLight(look) ? 'light' : 'dark' });
  return JSON.stringify({ first: css(decodeLook(site.look) ?? PLAIN), ...Object.fromEntries(Object.keys(VERSIONS).map((v) => [v, css(decodeLook(v)!)])) }).replace(/</g, '\\u003c');
};

/** Fills the page head from src/site.config.ts, so titles and link previews are edited in one place. */
function headFromConfig(): Plugin {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const base = site.url ? site.url.replace(/\/?$/, '/') : '';
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    jobTitle: site.role,
    worksFor: { '@type': 'Organization', name: site.employer },
    alumniOf: { '@type': 'CollegeOrUniversity', name: site.education.university },
    homeLocation: site.location,
    ...(base && { url: base }),
    sameAs: [site.contact.linkedin, site.contact.github, site.contact.advisorProfile].filter((l) => !isPlaceholder(l)),
  };
  return {
    name: 'head-from-config',
    transformIndexHtml(html) {
      const head = [
        `<title>${esc(site.title)}</title>`,
        `<meta name="description" content="${esc(site.description)}">`,
        `<meta name="author" content="${esc(site.name)}">`,
        base && `<link rel="canonical" href="${esc(base)}">`,
        `<meta property="og:type" content="profile">`,
        `<meta property="og:title" content="${esc(site.title)}">`,
        `<meta property="og:description" content="${esc(site.description)}">`,
        `<meta property="og:image" content="${esc(base)}images/share.jpg">`,
        `<meta property="og:image:width" content="1200">`,
        `<meta property="og:image:height" content="630">`,
        base && `<meta property="og:url" content="${esc(base)}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`,
      ];
      return html
        .replace('<!--head-->', head.filter(Boolean).join('\n    '))
        .replace('__LOOKS__', () => headLooks());
    },
  };
}

export default defineConfig({
  // Relative paths, so the same build works at username.github.io and username.github.io/any-repo-name.
  base: './',
  plugins: [react(), tailwindcss(), headFromConfig()],
  build: { target: 'es2022', assetsInlineLimit: 2048 },
});
