// Planet biomes. The graphics layer owns the exact palettes; these fields describe
// which terrain features exist so map generation and rendering agree.
// liquid: kind of LIQUID terrain ('water' | 'lava' | 'acid' | 'chasm' | null)
// forest: kind of FOREST terrain ('jungle' | 'fungus' | 'icespikes' | null)
// resource: crystal colour key, beast: whether planet beasts may appear.

export const BIOMES = Object.freeze({
  desert: { name: 'Wüstenwelt',   liquid: 'chasm', forest: null,        resource: 'cyan',    beast: true,  ambient: 'warm' },
  ice:    { name: 'Eiswelt',      liquid: 'water', forest: 'icespikes', resource: 'amber',   beast: false, ambient: 'cold' },
  jungle: { name: 'Dschungelwelt',liquid: 'water', forest: 'jungle',    resource: 'magenta', beast: false, ambient: 'humid' },
  moon:   { name: 'Mondwelt',     liquid: 'chasm', forest: null,        resource: 'gold',    beast: false, ambient: 'vacuum' },
  lava:   { name: 'Vulkanwelt',   liquid: 'lava',  forest: null,        resource: 'lime',    beast: true,  ambient: 'hot' },
  toxic:  { name: 'Giftwelt',     liquid: 'acid',  forest: 'fungus',    resource: 'cyan',    beast: true,  ambient: 'alien' },
  ashen:  { name: 'Aschewelt',    liquid: 'lava',  forest: null,        resource: 'violet',  beast: true,  ambient: 'dusk' },
});
