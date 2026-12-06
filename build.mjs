// Bundles src/main.js (three.js included) and inlines JS + CSS into a single dist/index.html.
// usage: node build.mjs [--dev]   (--dev keeps the bundle unminified)
import * as esbuild from 'esbuild';
import fs from 'node:fs';

const dev = process.argv.includes('--dev');
const t0 = Date.now();
// audio synthesis worker, inlined as a string and started from a Blob URL at runtime
const worker = await esbuild.build({ entryPoints: ['src/audio/worker.js'], bundle: true, format: 'iife', minify: !dev, write: false, target: ['es2020', 'safari15'], logLevel: 'warning' });
const res = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: !dev,
  target: ['es2020', 'safari15'],
  write: false,
  legalComments: 'eof', // keeps the three.js MIT notice in the shipped file
  define: { 'process.env.NODE_ENV': '"production"', __AUDIO_WORKER__: JSON.stringify(worker.outputFiles[0].text) },
  logLevel: 'warning',
});
let js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/style.css', 'utf8');
const html = fs.readFileSync('src/index.html', 'utf8')
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => js);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
// cloud save server: one file with the shared progress rules inlined, for the server's Node 18
await esbuild.build({ entryPoints: ['server/api.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: 'dist/server.mjs', logLevel: 'warning' });
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB, dist/server.mjs in ${Date.now() - t0} ms${dev ? ' (dev)' : ''}`);
