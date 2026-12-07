// Starter snippets for the Strudel editor (all of them run through StrudelSource in the tests).

export const STRUDEL_EXAMPLES = Object.freeze({
  'Melody': 'note("c4 [e4,g4] ~ <a4 b4> g4 e4 ~ c5")',
  'Scale run': 'n("0 2 4 7 4 2").scale("C3:minor pentatonic")',
  'Bass pulse': 'note("c2 ~ c2 [~ eb2] g1 ~ c2 ~").every(4, rev)',
  'Chords': 'note("<[c3,eb3,g3] [ab2,c3,eb3] [bb2,d3,f3] [g2,bb2,d3]>")',
  'Layers': 'stack(\n  note("c2 ~ c2 ~"),\n  note("<[c4,e4,g4] [a3,c4,e4]>").slow(2)\n)',
  'Euclid': 'note("c3(5,8) e3(3,8,2)")',
});
