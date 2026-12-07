// Starter snippets for an instrument's Strudel mode (all of them run through StrudelSource in the tests), as plain text: the
// domain only stores and offers them, the Strudel package that runs them lives in sources/. `gain` 1 is an accent, about .7 a normal note.

export const STRUDEL_EXAMPLES = Object.freeze({
  'Acid line': 'note("c2 ~ c2 [~ eb2] g1 ~ c2 ~").gain("1 ~ .7 .7 1 ~ .7 ~")',
  'Scale run': 'n("0 2 4 7 4 2").scale("C3:minor pentatonic").gain("1 .7 .7 .7 1 .7")',
  'Euclid': 'note("c2(5,8)").every(4, rev)',
  'Octave jumps': 'note("c2 c3 c2 c3 eb2 eb3 g1 g2")',
  'Slow melody': 'note("<[c3 eb3 g3 bb3] [ab2 c3 eb3 g3]>").slow(2)',
});

/** The Strudel text a new instrument starts with: the first example. */
export const DEFAULT_STRUDEL_CODE = STRUDEL_EXAMPLES['Acid line'];
