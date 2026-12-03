// v13 release build of the web game: one minified, tree-shaken bundle (game.js) instead of 70 source
// files and the whole of three.js, plus the sound worker (synthwork.js). The output folder is what the
// website, the Android app and the Windows app ship. web-demo/ itself stays as it is (for development).
// Usage: node tools/build-web.mjs <outDir>
// Needs esbuild 0.24 and three 0.160.0 where Node can find them (e.g. npm i esbuild@0.24 three@0.160.0, NODE_PATH).
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(repo, 'web-demo');
const out = path.resolve(process.argv[2] || path.join(repo, 'build-web'));
const three = path.resolve(path.dirname(require.resolve('three')), '..');   // three/build/three.cjs -> three/

fs.rmSync(out, { recursive: true, force: true });
const skip = (rel) => /^(src|js)([\\/]|$)/.test(rel) || /^download([\\/]|$)/.test(rel) || rel === 'sw.js';
fs.cpSync(web, out, { recursive: true, filter: (src) => !skip(path.relative(web, src)) });
fs.copyFileSync(path.join(web, 'js/vendor/THREE-LICENSE.txt'), path.join(out, 'THREE-LICENSE.txt'));

// 'three' from its source modules (so unused parts are left out); 'three/addons/...' from the copies in js/vendor.
const addons = {
  name: 'addons',
  setup(b) { b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(web, 'js/vendor/addons', a.path.slice('three/addons/'.length)) })); },
};
const res = await esbuild.build({
  entryPoints: { game: path.join(web, 'src/main.js'), synthwork: path.join(web, 'src/synthwork.js') },
  outdir: out, bundle: true, format: 'esm', minify: true, target: ['es2020'], legalComments: 'none',
  alias: { three: path.join(three, 'src/Three.js') }, plugins: [addons], metafile: true, logLevel: 'warning',
});
for (const css of fs.readdirSync(path.join(out, 'css')).filter((f) => f.endsWith('.css'))) {
  const p = path.join(out, 'css', css);
  fs.writeFileSync(p, (await esbuild.transform(fs.readFileSync(p, 'utf8'), { loader: 'css', minify: true })).code);
}
// The page loads the bundle (no import map needed any more).
const ip = path.join(out, 'index.html');
let html = fs.readFileSync(ip, 'utf8');
html = html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
html = html.replace(/src\/main\.js(\?v=[\w.]+)?/, (m, v) => 'game.js' + (v || ''));
if (!html.includes('game.js')) throw new Error('index.html: main script not found');
fs.writeFileSync(ip, html);
for (const [f, o] of Object.entries(res.metafile.outputs)) console.log(path.relative(out, f).padEnd(16), (o.bytes / 1024).toFixed(1), 'KB');
console.log('built', out);
