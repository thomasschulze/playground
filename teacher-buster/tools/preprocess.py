#!/usr/bin/env python3
"""Insert an acme '!zone' before every global label so that '.local' labels are scoped per routine."""
import os
import re
import sys

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
pat = re.compile(r'^([A-Za-z_][A-Za-z0-9_]*):')
for name in os.listdir(src):
    if not name.endswith('.asm'):
        continue
    out = []
    with open(os.path.join(src, name)) as f:
        for line in f:
            m = pat.match(line)
            if m:
                out.append(f"!zone {m.group(1)}\n")
            out.append(line)
    with open(os.path.join(dst, name), 'w') as f:
        f.writelines(out)
