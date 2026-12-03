#!/usr/bin/env python3
"""Writes <root>/sw.js: the offline cache for the game (run it before every deploy).
Usage: python3 tools/make-sw.py [root]   (root: web-demo by default, or the release build folder)

v13: every file is listed with a hash of its contents. A new version only downloads the files
whose hash changed (the rest are reused from the cache), and files no longer used are removed.
Code (html/js/css) is fetched fresh when online (so updates show at once) and comes from the
cache when offline. Everything else (3D models, sounds, textures) comes from the cache first.
"""
import hashlib, json, os, sys
ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web-demo')
SKIP = {'sw.js', '.htaccess'}
files, allh = {}, hashlib.sha1()
for d, dirs, names in os.walk(ROOT):
    dirs.sort()
    rel_d = os.path.relpath(d, ROOT)
    if rel_d.startswith('download'):
        continue
    for n in sorted(names):
        if n in SKIP or n.startswith('.'):
            continue
        rel = os.path.normpath(os.path.join(rel_d, n)).replace(os.sep, '/')
        with open(os.path.join(d, n), 'rb') as f:
            data = f.read()
        files['./' + rel] = hashlib.sha1(data).hexdigest()[:10]
        allh.update(rel.encode() + data)
files = dict(sorted(files.items()))
version = allh.hexdigest()[:10]
js = """// City Thief offline cache (made by tools/make-sw.py - do not edit by hand). Version %s.
// v13: each file has a hash of its contents - an update downloads only the files that changed.
const CACHE = 'citythief-files';
const FILES = %s;
const scope = () => new URL(self.registration.scope);
const keyOf = (p) => new URL(p, scope()).href + '?h=' + FILES[p];
const sha = async (res) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await res.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), have = new Set((await c.keys()).map((r) => r.url));
    const todo = Object.keys(FILES).filter((p) => !have.has(keyOf(p)));
    let i = 0;
    const one = async () => {
      while (i < todo.length) {
        const p = todo[i++];
        // Same file already saved by an older version (any cache)? Reuse it when its contents match.
        const old = await caches.match(new URL(p, scope()).href, { ignoreSearch: true });
        if (old && old.ok && (await sha(old.clone())) === FILES[p]) { await c.put(keyOf(p), old); continue; }
        const res = await fetch(p, { cache: 'no-cache' });   // asks the server "changed?" - no second download of what the page just loaded
        if (!res.ok) throw new Error(p);
        await c.put(keyOf(p), res);
      }
    };
    await Promise.all([one(), one(), one(), one()]);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // caches of old versions
    const c = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(keyOf));
    for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);   // files no longer used
    await self.clients.claim();
  })());
});
const CODE = /\\.(html|js|css|webmanifest)$/;
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  let p = './' + url.pathname.slice(scope().pathname.length);
  if (req.mode === 'navigate' || p === './') p = './index.html';
  const cached = () => (FILES[p] ? caches.open(CACHE).then((c) => c.match(keyOf(p))) : Promise.resolve(undefined));
  if (req.mode === 'navigate' || CODE.test(url.pathname)) {
    // Fresh when online, cached when offline.
    e.respondWith(fetch(req).catch(() => cached().then((r) => r || caches.match(req, { ignoreSearch: true }))));
  } else {
    e.respondWith(cached().then((r) => r || fetch(req)));
  }
});
""" % (version, json.dumps(files, indent=0).replace('\n', '\n  ').replace('{\n  ', '{\n  ', 1))
with open(os.path.join(ROOT, 'sw.js'), 'w') as f:
    f.write(js)
print('sw.js:', len(files), 'files, version', version)
