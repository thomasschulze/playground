import { RARITY, SLOT_NAMES, BASES } from '../data/items.js';
import { iconCanvas } from '../render/art/icons.js';
import { STAT_NAMES } from '../data/classes.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const MOD_NAMES = { str: 'Stärke', agi: 'Geschick', int: 'Intellekt', vit: 'Zähigkeit', armor: 'Rüstung', hp: 'Lebenspunkte', acc: 'Trefferchance', dodge: 'Ausweichen', crit: 'Krit.-Chance', dmg: 'Schaden' };
export const CAT_NAMES = { melee: 'Nahkampfwaffe', ranged: 'Schusswaffe', focus: 'Hack-Gerät', shield: 'Schild', armor: 'Rüstung', trinket: 'Zubehör', consumable: 'Verbrauchsgut', junk: 'Handelsware', quest: 'Questgegenstand', gold: 'Währung' };

const iconCache = new Map();
export function iconURL(key, kind = 'item') {
  const k = kind + key;
  if (!iconCache.has(k)) iconCache.set(k, iconCanvas(key, kind).toDataURL());
  return iconCache.get(k);
}
export const itemIcon = (it, size = 40) => `<img class="ico" style="width:${size}px;height:${size}px" src="${iconURL(it.icon || 'scrap')}" alt="">`;
export const rarityOf = (it) => RARITY[it.rarity || 0];

/** HTML für Gegenstands-Tooltip; cmp = aktuell angelegter Gegenstand desselben Slots. */
export function itemTip(it, cmp = null, price = null) {
  const r = rarityOf(it);
  const lines = [];
  lines.push(`<div class="tt-name" style="color:${r.color}">${esc(it.name)}</div>`);
  const sub = [CAT_NAMES[it.cat] || '', it.slot ? SLOT_NAMES[it.slot] : '', it.rarity ? r.name : ''].filter(Boolean).join(' · ');
  lines.push(`<div class="tt-sub">${esc(sub)}</div>`);
  if (it.dmg) {
    const avg = (it.dmg[0] + it.dmg[1]) / 2 + (it.plus || 0);
    const d = cmp && cmp.dmg ? avg - ((cmp.dmg[0] + cmp.dmg[1]) / 2 + (cmp.plus || 0)) : 0;
    lines.push(`<div class="tt-line">Schaden <b>${it.dmg[0] + (it.plus || 0)}–${it.dmg[1] + (it.plus || 0)}</b>${cmpArrow(d)}${it.range > 1 ? ` · Reichweite ${it.range}` : ''}${it.element === 'elektro' ? ' · <span style="color:#7fe8ff">Elektro</span>' : ''}</div>`);
  }
  if (it.armor) { const d = cmp ? (it.armor + (it.plus || 0)) - ((cmp.armor || 0) + (cmp.plus || 0)) : 0; lines.push(`<div class="tt-line">Rüstung <b>${it.armor + (it.plus || 0)}</b>${cmpArrow(d)}</div>`); }
  for (const [k, v] of Object.entries(it.mods || {})) if (v) lines.push(`<div class="tt-mod">+${v}${k === 'crit' || k === 'acc' || k === 'dodge' ? '' : ''} ${MOD_NAMES[k] || k}</div>`);
  const b = BASES[it.base];
  if (b?.use) lines.push(`<div class="tt-use">Benutzen: ${esc(it.desc)}</div>`); else if (it.desc) lines.push(`<div class="tt-desc">„${esc(it.desc)}"</div>`);
  if (it.qty > 1) lines.push(`<div class="tt-line">Anzahl: ${it.qty}</div>`);
  if (price !== null) lines.push(`<div class="tt-price">${price} Schrauben</div>`);
  else if (it.value) lines.push(`<div class="tt-price">Wert ${it.value}</div>`);
  return lines.join('');
}
const cmpArrow = (d) => (d > 0.05 ? ` <span class="up">▲ +${Math.round(d * 10) / 10}</span>` : d < -0.05 ? ` <span class="down">▼ ${Math.round(d * 10) / 10}</span>` : '');

export const statLine = (k, p) => `${STAT_NAMES[k]}: ${p.totals[k]}`;
export const pct = (v) => `${Math.round(v)} %`;
