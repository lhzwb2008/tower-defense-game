// Validate either the new upload or the ZIP retrieved using GamePix's Download build.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const game = 'platforms/gamepix';
const zip = resolve(process.argv[2] || `${game}/release/cloudhold-gamepix.zip`);
const unzip = (flag, ...args) => execFileSync('unzip', [flag, zip, ...args], { maxBuffer: 4 * 1024 ** 2 });
const entries = unzip('-Z1').toString().trimEnd().split(/\r?\n/);
assert.deepEqual(entries, ['index.html'], 'Expected a single index.html at the ZIP root');
const index = unzip('-p', 'index.html'); // also checks the entry CRC
assert(index.equals(readFileSync(`${game}/dist/index.html`)), 'ZIP entry differs from the current GamePix build');
const html = index.toString();
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
assert(html.includes(`name="game-build" content="cloudhold-${version}"`), 'Stale game build');
const head = readFileSync(`${game}/head.html`, 'utf8').trim();
assert(head.includes('https://integration.gamepix.com/sdk/v3/gamepix.sdk.js'));
assert(head.includes('GamePixConfig') && head.includes('manual'));
assert(html.includes(head) && html.indexOf(head) < html.indexOf('</head>'), 'SDK missing from HTML head');
assert(html.includes('.lifecycle.gameStart(') && html.includes('.lifecycle.loaded('), 'Wrong platform adapter');
console.log(`GamePix ${version} PASS · root index.html · ${index.length} bytes · SHA-256 ${createHash('sha256').update(index).digest('hex')}`);
