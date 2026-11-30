import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(join(root, 'src/template.html'), 'utf8');
const css = readFileSync(join(root, 'src/style.css'), 'utf8');

const result = await build({
  entryPoints: [join(root, 'src/game.js')],
  bundle: true,
  write: false,
  format: 'iife',
  target: ['chrome100', 'safari15'],
  minify: process.argv.includes('--min'),
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
});

let js = result.outputFiles[0].text;
// Never let a bundled string terminate the inline script tag.
js = js.replace(/<\/script/gi, '<\\/script');

let html = template.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
writeFileSync(join(root, 'index.html'), html);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), html);
writeFileSync(join(root, 'neon-harbor-desktop.html'), html);
console.log(`built index.html  ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB  (js ${(Buffer.byteLength(js) / 1024).toFixed(1)} KiB)`);
