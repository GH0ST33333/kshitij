/**
 * Puts the text of the site into dist/index.html, so it can be read before any script runs,
 * by search engines, and with JavaScript switched off. Then removes the temporary server build.
 */
import { readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { render } = await import(pathToFileURL('.ssr/entry-server.js').href);
const page = await readFile('dist/index.html', 'utf8');
if (!page.includes('<!--app-->')) throw new Error('dist/index.html has no place for the text.');
await writeFile('dist/index.html', page.replace('<!--app-->', () => render()));
await rm('.ssr', { recursive: true });
console.log('Text added to dist/index.html');
