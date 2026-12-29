// Bundles src/main.js (three.js included) and inlines JS + CSS into a single HTML file.
// usage: node build.mjs [--dev] [--platform <name>]
//   (no platform)    dist/index.html (the self-hosted game) + dist/server.mjs (cloud save server)
//   --platform poki              platforms/poki/dist/index.html + platforms/poki/release/cloudhold-poki.zip
//   --platform crazygames        platforms/crazygames/dist/index.html + release/cloudhold-crazygames.zip
//   --platform gamepix           platforms/gamepix/dist + release/cloudhold-gamepix.zip
//   --platform playgama          platforms/playgama/dist + release/cloudhold-playgama.zip
// A platform build swaps src/platform.js for platforms/<name>/adapter.js and puts platforms/<name>/head.html
// (SDK script tags) into <head>. Files in platforms/<name>/files/ are copied next to index.html and into
// the zip (Playgama's config has to sit beside index.html). --dev keeps the bundle unminified.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const dev = process.argv.includes('--dev');
const pi = process.argv.indexOf('--platform');
const plat = pi > 0 ? process.argv[pi + 1] : null;
const pdir = plat && path.resolve('platforms', plat);
if (plat && !fs.existsSync(path.join(pdir, 'adapter.js'))) { console.error(`unknown platform "${plat}": platforms/${plat}/adapter.js not found`); process.exit(1); }
const t0 = Date.now();
// src/main.js imports './platform.js'; a platform build resolves it to the platform's adapter instead
const platformPlugin = {
  name: 'platform',
  setup(b) {
    b.onResolve({ filter: /^\.\/platform\.js$/ }, (args) => (['main.js', 'launch.js'].some(f => args.importer === path.resolve('src', f)) ? { path: path.join(pdir, 'adapter.js') } : undefined));
  },
};
// audio synthesis worker, inlined as a string and started from a Blob URL at runtime
const worker = await esbuild.build({ entryPoints: ['src/audio/worker.js'], bundle: true, format: 'iife', minify: !dev, write: false, target: ['es2020', 'safari15'], logLevel: 'warning' });
const res = await esbuild.build({
  entryPoints: ['src/launch.js'],
  bundle: true,
  format: 'iife',
  minify: !dev,
  target: ['es2020', 'safari15'],
  write: false,
  legalComments: 'eof', // keeps the three.js MIT notice in the shipped file
  define: { 'process.env.NODE_ENV': '"production"', __AUDIO_WORKER__: JSON.stringify(worker.outputFiles[0].text) },
  // Keep app save calls scoped to Bridge without patching the SDK's Storage API.
  inject: plat === 'playgama' ? [path.join(pdir, 'storage.js')] : [],
  plugins: plat ? [platformPlugin] : [],
  logLevel: 'warning',
});
let js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/style.css', 'utf8');
const headFile = plat && path.join(pdir, 'head.html');
const head = headFile && fs.existsSync(headFile) ? fs.readFileSync(headFile, 'utf8').trim() : '';
const html = fs.readFileSync('src/index.html', 'utf8')
  .replace('<!--__HEAD__-->', () => head)
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => js);
const out = plat ? path.join(pdir, 'dist') : 'dist';
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
let extra = '';
if (!plat) {
  // cloud save server: one file with the shared progress rules inlined, for the server's Node 18
  await esbuild.build({ entryPoints: ['server/api.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: 'dist/server.mjs', logLevel: 'warning' });
  extra = ', dist/server.mjs';
} else if (!dev) {
  // the upload for the portal: a zip with index.html at its root
  const rel = path.join(pdir, 'release');
  fs.mkdirSync(rel, { recursive: true });
  const zip = path.join(rel, `cloudhold-${plat}.zip`);
  fs.rmSync(zip, { force: true });
  const packed = [path.join(out, 'index.html')];
  const filesDir = path.join(pdir, 'files');
  if (fs.existsSync(filesDir)) {
    for (const name of fs.readdirSync(filesDir)) {
      const src = path.join(filesDir, name);
      if (!fs.statSync(src).isFile()) continue;
      const dest = path.join(out, name);
      fs.copyFileSync(src, dest);
      packed.push(dest);
    }
  }
  try { execFileSync('zip', ['-q', '-j', '-X', zip, ...packed]); extra = `, ${path.relative('.', zip)}`; } catch (e) { extra = ` (zip failed: ${e.message})`; }
}
console.log(`${path.relative('.', path.join(out, 'index.html'))} ${(html.length / 1024).toFixed(0)} KB${extra} in ${Date.now() - t0} ms${dev ? ' (dev)' : ''}`);
