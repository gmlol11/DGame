import { readFile, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
let html = await readFile(new URL('index.html', dist), 'utf8');
const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/);
if (!script || !style) throw new Error('Missing Vite entry script or stylesheet in dist/index.html');

function readAsset(path) {
  return readFile(new URL(path.replace(/^\.?\//, ''), dist), 'utf8');
}

const [js, css] = await Promise.all([readAsset(script[1]), readAsset(style[1])]);
// Escape raw HTML end tags even when they occur inside JS or CSS strings.
const safeJs = js.replace(/<\/script/gi, '<\\/script');
const safeCss = css.replace(/<\/style/gi, '<\\/style');
html = html.replace(script[0], () => `<script type="module">${safeJs}</script>`);
html = html.replace(style[0], () => `<style>${safeCss}</style>`);
await writeFile(new URL('DGame.html', dist), html);
