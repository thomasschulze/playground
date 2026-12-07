#!/usr/bin/env python3
"""mkscript.py "frames:bits,frames:bits,..." -> build/test_script.inc
bits: U=1 D=2 L=4 R=8 F=16; give letters e.g. "30:-,5:F,60:R,10:RU" ('-' = nothing)"""
import sys
M = {'U': 1, 'D': 2, 'L': 4, 'R': 8, 'F': 16}
spec = sys.argv[1]
out = sys.argv[2]
rows = []
for part in spec.split(','):
    part = part.strip()
    if not part:
        continue
    n, b = part.split(':')
    n = int(n)
    v = 0
    for ch in b:
        if ch != '-':
            v |= M[ch]
    while n > 255:
        rows.append((255, v))
        n -= 255
    if n:
        rows.append((n, v))
rows.append((0, 0))
with open(out, 'w') as f:
    f.write("test_script:\n")
    for n, v in rows:
        f.write(f" !byte {n},{v}\n")
