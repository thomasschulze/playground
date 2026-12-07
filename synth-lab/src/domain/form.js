// The song form (Music Lab's "Form"): an ordered list of sections, each with a number of bars and the instruments that
// play in it, and a loop point. Pure functions; every change returns a new form.
// Error policy: `sanitizeForm` is an I/O boundary (lenient); the editing functions throw RangeError for a bad section index or an
// unknown instrument, and TypeError for a flag that is not a boolean.

import { clamp, finiteOr } from './math.js';
import { INSTRUMENT_IDS, INSTRUMENT_DEFINITIONS } from './instrument-definitions.js';

export const MIN_SECTION_BARS = 1;
export const MAX_SECTION_BARS = 16;
export const MAX_SECTIONS = 24;

/**
 * @typedef {object} Section
 * @property {number} bars        MIN_SECTION_BARS..MAX_SECTION_BARS
 * @property {import('./instrument-definitions.js').InstrumentId[]} active  ids of the instruments that play in this section (INSTRUMENT_IDS order)
 */

/**
 * @typedef {object} Form
 * @property {Section[]} sections  at least one
 * @property {number} loopFrom     index of the section the song returns to after the last one
 * @property {boolean} loop        false: the song ends after the last section
 */

/**
 * Where in the form a bar is.
 * @typedef {object} SongPosition
 * @property {number} section        index of the section
 * @property {number} sections       number of sections
 * @property {number} barInSection   0-based
 * @property {number} sectionBars
 * @property {import('./instrument-definitions.js').InstrumentId[]} active  the instruments that play in the section
 */

const section = (bars, active) => ({ bars, active: INSTRUMENT_IDS.filter((id) => active.includes(id)) });

/** Bars of the sections of Music Lab's standard form. */
export const STANDARD_FORM_BARS = Object.freeze([4, 8, 8, 4, 8]);

/**
 * Music Lab's standard 4/8/8/4/8 form. Which instrument plays in which section is part of each instrument's definition
 * (`standardSections`): with the three built-in ones the bass opens alone, the arp joins, the lead comes in for the climax, a
 * short breakdown leaves the arp only, and a closing part brings back bass and lead. An instrument without a plan plays in
 * every section, so a new instrument is never silent.
 * @param {readonly {id: string, standardSections?: readonly number[]}[]} [definitions]  the instruments to plan for (default: all of them)
 * @returns {Form}
 */
export function standardForm(definitions = INSTRUMENT_DEFINITIONS) {
  const sections = STANDARD_FORM_BARS.map((bars, index) => section(bars, definitions
    .filter((def) => (def.standardSections ?? STANDARD_FORM_BARS.map((_, i) => i)).includes(index)).map((def) => def.id)));
  return { sections, loopFrom: 1, loop: true };
}

/** Sanitises a form from saved data or the UI. Unusable data gives the standard form. @returns {Form} */
export function sanitizeForm(data) {
  const raw = Array.isArray(data?.sections) ? data.sections.slice(0, MAX_SECTIONS).filter((s) => s && typeof s === 'object') : [];
  if (raw.length === 0) return standardForm();
  const sections = raw.map((s) => section(clamp(Math.round(finiteOr(s.bars, 4)), MIN_SECTION_BARS, MAX_SECTION_BARS), Array.isArray(s.active) ? s.active : []));
  return { sections, loopFrom: clamp(Math.round(finiteOr(data.loopFrom, 0)), 0, sections.length - 1), loop: data.loop !== false };
}

/** Number of bars of one run through all sections. */
export const totalBars = (form) => form.sections.reduce((sum, s) => sum + s.bars, 0);

/**
 * Where in the form `bar` (counted from the start of playback, 0-based) is. After the last section the song loops back to
 * `loopFrom`, or ends.
 * @param {Form} form
 * @param {number} bar
 * @returns {SongPosition|null}  null once a non-looping song has ended
 */
export function positionAt(form, bar) {
  const total = totalBars(form);
  let position = bar;
  if (position >= total) {
    if (!form.loop) return null;
    const intro = form.sections.slice(0, form.loopFrom).reduce((sum, s) => sum + s.bars, 0);
    position = intro + ((position - intro) % (total - intro));
  }
  for (let index = 0; index < form.sections.length; index++) {
    const { bars, active } = form.sections[index];
    if (position < bars) return { section: index, sections: form.sections.length, barInSection: position, sectionBars: bars, active };
    position -= bars;
  }
  return null;
}

const assertSection = (form, index) => {
  if (!Number.isInteger(index) || index < 0 || index >= form.sections.length) throw new RangeError(`No section ${index} in a form of ${form.sections.length}`);
};
const replaceSections = (form, sections) => ({ ...form, sections, loopFrom: clamp(form.loopFrom, 0, sections.length - 1) });

/** A new section after the last one (4 bars, the first instrument), at most MAX_SECTIONS. @returns {Form} */
export function addSection(form) {
  return form.sections.length >= MAX_SECTIONS ? form : replaceSections(form, [...form.sections, section(4, [INSTRUMENT_IDS[0]])]);
}

/** Removes a section; the last one cannot be removed. @returns {Form} */
export function removeSection(form, index) {
  assertSection(form, index);
  return form.sections.length === 1 ? form : replaceSections(form, form.sections.filter((_, i) => i !== index));
}

/** Moves a section up (`delta` -1) or down (1); at the ends nothing changes. @returns {Form} */
export function moveSection(form, index, delta) {
  assertSection(form, index);
  const target = index + delta;
  if (target < 0 || target >= form.sections.length) return form;
  const sections = [...form.sections];
  [sections[index], sections[target]] = [sections[target], sections[index]];
  return replaceSections(form, sections);
}

/** @returns {Form} */
export function withSectionBars(form, index, bars) {
  assertSection(form, index);
  const clamped = clamp(Math.round(finiteOr(bars, form.sections[index].bars)), MIN_SECTION_BARS, MAX_SECTION_BARS);
  return replaceSections(form, form.sections.map((s, i) => (i === index ? { ...s, bars: clamped } : s)));
}

/** Switches one instrument on or off in one section. @throws {RangeError} for a bad section or an unknown instrument @throws {TypeError} for a non-boolean `active` @returns {Form} */
export function withActive(form, index, instrument, active) {
  assertSection(form, index);
  if (typeof active !== 'boolean') throw new TypeError(`active must be a boolean, got ${JSON.stringify(active)}`);
  if (!INSTRUMENT_IDS.includes(instrument)) throw new RangeError(`Unknown instrument: ${instrument}`);
  return replaceSections(form, form.sections.map((s, i) => (i === index ? section(s.bars, active ? [...s.active, instrument] : s.active.filter((id) => id !== instrument)) : s)));
}

/** @returns {Form} */
export function withLoopFrom(form, index) {
  assertSection(form, index);
  return { ...form, loopFrom: index };
}

/** @returns {Form} */
export function withLoop(form, loop) {
  if (typeof loop !== 'boolean') throw new TypeError(`loop must be a boolean, got ${JSON.stringify(loop)}`);
  return { ...form, loop };
}
