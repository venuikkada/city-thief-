#!/usr/bin/env python3
"""Size report for the web game: raw bytes, the bytes a browser downloads (gzip for text files), groups, top 10.
Usage: python3 tools/size-report.py [web-dir] [--json out.json]"""
import gzip, json, os, sys
root = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(os.path.dirname(__file__), '..', 'web-demo')
TEXT = {'.js', '.css', '.html', '.json', '.txt', '.svg', '.webmanifest', '.hdr', '.glb'}
files = []
for d, _, fs in os.walk(root):
    for f in fs:
        p = os.path.join(d, f); rel = os.path.relpath(p, root)
        if rel.startswith('download/') or f == '.htaccess': continue
        raw = os.path.getsize(p); ext = os.path.splitext(f)[1].lower()
        wire = len(gzip.compress(open(p, 'rb').read(), 9)) if ext in TEXT else raw
        wire = min(wire, raw)
        g = rel.split('/')[0] if '/' in rel else 'page'
        if rel.startswith('assets/'): g = 'assets/' + rel.split('/')[1]
        files.append((rel, raw, wire, g))
groups = {}
for rel, raw, wire, g in files:
    a = groups.setdefault(g, [0, 0, 0]); a[0] += raw; a[1] += wire; a[2] += 1
tot_raw = sum(f[1] for f in files); tot_wire = sum(f[2] for f in files)
print(f"{'group':18} {'files':>5} {'raw KB':>9} {'download KB':>12}")
for g, (r, w, n) in sorted(groups.items(), key=lambda x: -x[1][0]):
    print(f"{g:18} {n:5} {r/1024:9.0f} {w/1024:12.0f}")
print(f"{'TOTAL':18} {len(files):5} {tot_raw/1024:9.0f} {tot_wire/1024:12.0f}   ({tot_raw/1048576:.2f} MB raw, {tot_wire/1048576:.2f} MB download)")
print('\nTop 10 files:')
for rel, raw, wire, g in sorted(files, key=lambda x: -x[1])[:10]:
    print(f"  {raw/1024:8.1f} KB  (download {wire/1024:7.1f} KB)  {rel}")
if '--json' in sys.argv:
    json.dump({'raw': tot_raw, 'wire': tot_wire, 'groups': groups, 'top': sorted(files, key=lambda x: -x[1])[:10]}, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
