// Im Browser: packt Sprites {key, sprite:{canvas,ox,oy,meta}} in Atlanten (Regalpackung) und liefert PNG-Daten + Index.
export function packAtlas(entries, { maxW = 2048, maxH = 2048, pad = 1 } = {}) {
  const items = entries
    .filter((e) => e.sprite)
    .map((e) => ({ key: e.key, s: e.sprite, w: e.sprite.canvas.width, h: e.sprite.canvas.height }))
    .sort((a, b) => b.h - a.h || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const pages = [];
  let page = null;
  const newPage = () => { page = { items: [], x: 0, y: 0, rowH: 0, w: 0, h: 0 }; pages.push(page); };
  newPage();
  for (const it of items) {
    if (page.x + it.w + pad > maxW) { page.y += page.rowH + pad; page.x = 0; page.rowH = 0; }
    if (page.y + it.h + pad > maxH) newPage();
    it.px = page.x; it.py = page.y;
    page.items.push(it);
    page.x += it.w + pad;
    page.rowH = Math.max(page.rowH, it.h);
    page.w = Math.max(page.w, page.x);
    page.h = Math.max(page.h, page.y + page.rowH);
  }
  return pages.map((p, n) => {
    const c = document.createElement('canvas');
    c.width = p.w; c.height = p.h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const frames = {};
    for (const it of p.items) {
      g.drawImage(it.s.canvas, it.px, it.py);
      const f = [it.px, it.py, it.w, it.h, it.s.ox | 0, it.s.oy | 0];
      if (it.s.meta) f.push(it.s.meta);
      frames[it.key] = f;
    }
    return { page: n, w: p.w, h: p.h, png: c.toDataURL('image/png'), frames };
  });
}
