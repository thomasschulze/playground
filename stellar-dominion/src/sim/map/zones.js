/**
 * Converts a compass position ('nw','n','ne','e','se','s','sw','w','c') into the
 * centre tile of a start zone for a map of size w×h.
 * @returns {{x:number,y:number}}
 */
export function zoneCenter(corner, w, h, margin = null) {
  const m = margin ?? (Math.min(w, h) >= 60 ? 10 : 9);
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const left = m;
  const right = w - 1 - m;
  const top = m;
  const bottom = h - 1 - m;
  switch (corner) {
    case 'nw': return { x: left, y: top };
    case 'n': return { x: cx, y: top };
    case 'ne': return { x: right, y: top };
    case 'e': return { x: right, y: cy };
    case 'se': return { x: right, y: bottom };
    case 's': return { x: cx, y: bottom };
    case 'sw': return { x: left, y: bottom };
    case 'w': return { x: left, y: cy };
    default: return { x: cx, y: cy };
  }
}
