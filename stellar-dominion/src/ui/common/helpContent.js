// Controls reference, shared by the help scene and the in-game pause menu.

export const HELP_SECTIONS = Object.freeze([
  {
    title: 'MAUS',
    rows: [
      ['Linksklick', 'Einheit / Gebäude wählen'],
      ['Rahmen ziehen', 'Mehrere Einheiten wählen'],
      ['Doppelklick', 'Alle dieses Typs auf dem Schirm'],
      ['Linksklick Boden', 'Bewegen'],
      ['Linksklick Feind', 'Angreifen'],
      ['Ernter > Kristalle', 'Ernten'],
      ['MBF erneut klicken', 'Bauhof entfalten'],
      ['Techniker > Feind', 'Gebäude erobern'],
      ['Rechtsklick', 'Abwählen / Abbrechen'],
      ['Shift + Klick', 'Einheit hinzufügen'],
    ],
  },
  {
    title: 'TASTATUR',
    rows: [
      ['Pfeiltasten', 'Karte scrollen'],
      ['Strg/Shift + 1-9', 'Gruppe speichern'],
      ['1-9', 'Gruppe wählen (2x: zentrieren)'],
      ['S', 'Stopp'],
      ['A', 'Angriffsbewegung'],
      ['D', 'MBF entfalten'],
      ['H / Pos1', 'Zur Basis'],
      ['Leertaste', 'Zum letzten Alarm'],
      ['+ / -', 'Spieltempo'],
      ['P', 'Pause'],
      ['Esc', 'Menü'],
    ],
  },
]);

export const HELP_TIPS = Object.freeze([
  'Seitenleiste: Linksklick baut, Rechtsklick bricht ab. Fertige Gebäude anklicken und platzieren.',
  'Gebäude nur auf Fels- oder festem Boden in der Nähe Ihrer Basis. Kraftwerke versorgen alles mit Energie.',
  'Touch: Tippen = Klick, Zwei-Finger-Ziehen = Scrollen, Lange drücken = Abwählen.',
]);

/** Draw the controls reference into a rectangle. */
export function drawHelp(ctx, gfx, { x, y, w }) {
  const c = gfx.palette;
  const colW = Math.floor((w - 10) / 2);
  HELP_SECTIONS.forEach((sec, i) => {
    const cx = x + i * (colW + 10);
    gfx.ui.caption(ctx, cx, y, colW, sec.title);
    sec.rows.forEach(([k, v], r) => {
      const ry = y + 14 + r * 11;
      gfx.font.draw(ctx, k, cx, ry, { color: c.amber });
      gfx.font.draw(ctx, v, cx + 96, ry, { color: c.text });
    });
  });
  let ty = y + 14 + 11 * 11 + 6;
  for (const tip of HELP_TIPS) {
    ty += 10 * gfx.font.drawWrapped(ctx, tip, x, ty, w, { color: c.cyanDim }) + 2;
  }
}
