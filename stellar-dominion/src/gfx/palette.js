// Hand-tuned colour ramps (dark → light). Every sprite is quantised onto these ramps,
// which keeps the whole game on a coherent, limited palette.

import { mixHex } from './core/canvas.js';

export const OUTLINE = '#0a0b10';

export const RAMPS = Object.freeze({
  metal:    ['#101218', '#1b1f27', '#2a2f39', '#3d434e', '#555c67', '#727a84', '#959ca4', '#c0c5ca'],
  concrete: ['#19191b', '#29292b', '#3b3a3c', '#504f50', '#6a6866', '#868380', '#a6a29c', '#c8c3b9'],
  steel:    ['#121620', '#1d2431', '#2b3546', '#3d4a5f', '#55657c', '#73859c', '#98a9bd', '#c4d1de'],
  dark:     ['#07080b', '#0e1015', '#161920', '#20242d', '#2c313b', '#3a404b'],
  rubber:   ['#0a0a0c', '#141417', '#1f1f23', '#2c2c31', '#3c3c42', '#4f4f56'],
  glass:    ['#0a1c2b', '#103954', '#185f80', '#2b8fb3', '#5cc4de', '#aeeaf6', '#effcff'],
  lamp:     ['#4a2a06', '#8c520c', '#d08a16', '#f6c03a', '#ffe78a', '#fffbe0'],
  hazard:   ['#2e2306', '#5e4a0e', '#a07e16', '#d8ae22', '#f2d24e', '#fbea98'],
  rust:     ['#24120a', '#3f2012', '#5e321b', '#7d4826', '#9c6234', '#b97f4a'],
  skin:     ['#2e1c14', '#5a3626', '#86553a', '#b07a56', '#d4a47a', '#ecc9a0'],
  olive:    ['#14170e', '#222717', '#343b22', '#4a532f', '#626d3e', '#7e8a52'],
  bone:     ['#2a251c', '#4a4232', '#6e634b', '#958867', '#bbae88', '#ded3b0'],
  plasma:   ['#2a0620', '#5c0c44', '#9a1870', '#d8309a', '#ff6ec4', '#ffc4ea', '#ffffff'],
  fire:     ['#2a0802', '#5e1404', '#a02a06', '#dc540e', '#f8901e', '#ffcc4a', '#fff4b4', '#ffffff'],
  smoke:    ['#141416', '#222225', '#333336', '#47474a', '#5e5e60', '#7a7a7b'],
  energy:   ['#06202a', '#0a4458', '#10708c', '#20a6c0', '#5ad8ea', '#b4f6fc', '#ffffff'],
});

/** Team colour ramps (6 shades) – used for recolourable panels on units and structures. */
export const TEAM_RAMPS = Object.freeze({
  blue:   ['#0c1838', '#163064', '#244f96', '#3674c6', '#5c9ee8', '#a2cdfb'],
  red:    ['#350a0c', '#601416', '#922020', '#c4382a', '#e8644a', '#fca38a'],
  orange: ['#361806', '#66300a', '#9a5010', '#cc7818', '#eea63a', '#ffd27c'],
  purple: ['#220e38', '#3e1a62', '#5e2a8e', '#8242b6', '#aa6ade', '#d4a4f6'],
  green:  ['#0a2810', '#14461a', '#206826', '#328c34', '#54b24a', '#94da7a'],
  yellow: ['#382e08', '#645410', '#968018', '#c6ae28', '#e6d44a', '#fbf19a'],
});

/** Crystal (resource) ramps, 7 shades. */
export const CRYSTAL_RAMPS = Object.freeze({
  cyan:    ['#062432', '#0a4558', '#0f6e88', '#1aa0b8', '#46d0e0', '#a2f2f8', '#ffffff'],
  amber:   ['#361604', '#6a3006', '#a8540c', '#e08418', '#fbb540', '#ffe39a', '#ffffff'],
  magenta: ['#300626', '#5e0c4c', '#981a78', '#d0349e', '#f466c6', '#ffbeeb', '#ffffff'],
  gold:    ['#2e2206', '#5e460c', '#987416', '#d0a822', '#f2d24a', '#fff1a8', '#ffffff'],
  lime:    ['#0e2a06', '#1e520c', '#367e14', '#58b01e', '#8ee03a', '#d0fa8e', '#ffffff'],
  violet:  ['#1a0838', '#341266', '#542098', '#7a3ac8', '#a66cee', '#d8b4fe', '#ffffff'],
});

/**
 * Biome palettes. Ramps are dark → light; the terrain renderer picks indices from
 * texture + relief lighting and dithers between neighbouring shades.
 */
export const BIOME_PALETTES = Object.freeze({
  desert: {
    ground:   ['#4a2c1a', '#6a3f22', '#8c562c', '#ab6f38', '#c58a48', '#d9a65e', '#e9c27c'],
    rough:    ['#5a321a', '#7c4622', '#9f5e2c', '#bd7838', '#d39346', '#e4b060', '#f0cb82'],
    rock:     ['#1f1714', '#2e221d', '#3e2f27', '#504033', '#655140', '#7a634e', '#8f775d'],
    mountain: ['#1c100c', '#2e1912', '#45241a', '#5e3222', '#7a432c', '#985a38', '#b87448', '#d4935e'],
    liquid:   ['#050304', '#0b0708', '#130c0d', '#1c1213', '#281a19', '#352322'],
    forest:   ['#1c2410', '#2c3818', '#3e4e20', '#56682c', '#6e843a'],
    sky: '#f0b070',
  },
  ice: {
    ground:   ['#56677e', '#6f839c', '#8ba0b9', '#a8bed3', '#c6d8e8', '#dfeaf4', '#f3f8fc'],
    rough:    ['#4c5d76', '#647992', '#8197b1', '#9fb6cc', '#bfd2e4', '#dae7f2', '#f0f6fb'],
    rock:     ['#1d2230', '#2a3142', '#3a4356', '#4c576c', '#606d84', '#78869c', '#93a1b4'],
    mountain: ['#172236', '#223354', '#30497a', '#46659e', '#6488bc', '#8aaed6', '#b6d2ec', '#e2f0fa'],
    liquid:   ['#06122a', '#0b1e40', '#122c5c', '#1b3f7c', '#28589c', '#4378b8', '#79a8d6', '#c4e0f4'],
    forest:   ['#1e3a52', '#2e5878', '#4a80a4', '#78b0cc', '#b0dcec', '#e8fafe'],
    sky: '#b8d8f0',
  },
  jungle: {
    ground:   ['#1a2410', '#283616', '#384a1c', '#4a5e22', '#5e742a', '#768c36', '#90a446'],
    rough:    ['#1e2410', '#2c3415', '#3d451a', '#50581f', '#646c26', '#7a8030', '#92963e'],
    rock:     ['#1d201c', '#2a2e28', '#393e36', '#4b5146', '#5f6658', '#767e6d', '#8f9784'],
    mountain: ['#181b15', '#252a20', '#353c2d', '#475140', '#5b6852', '#748268', '#909d82', '#b0bb9e'],
    liquid:   ['#081612', '#0e241e', '#14342b', '#1c4638', '#265a48', '#357058', '#4e8c6e', '#7cb492'],
    forest:   ['#081408', '#10260f', '#183a16', '#22501e', '#2e6828', '#3e8232', '#549e3e', '#76bc52'],
    sky: '#a8d090',
  },
  moon: {
    ground:   ['#26262c', '#36363e', '#4a4a52', '#5f5f67', '#76767d', '#8f8f94', '#ababae'],
    rough:    ['#222228', '#323239', '#45454d', '#5a5a61', '#707077', '#88888e', '#a2a2a6'],
    rock:     ['#18181d', '#232329', '#303037', '#3f3f47', '#505058', '#63636b', '#78787f'],
    mountain: ['#141418', '#1f1f25', '#2c2c33', '#3c3c44', '#4f4f58', '#66666e', '#808087', '#9e9ea3'],
    liquid:   ['#020203', '#060608', '#0b0b0e', '#111115', '#18181d', '#202026'],
    forest:   ['#26262c', '#36363e', '#4a4a52', '#5f5f67', '#76767d'],
    sky: '#c0c0d0',
  },
  lava: {
    ground:   ['#161012', '#22191a', '#302322', '#3f2e2b', '#503b36', '#634a42', '#795b50'],
    rough:    ['#140e10', '#201617', '#2d1f1e', '#3b2926', '#4b3530', '#5e433b', '#735348'],
    rock:     ['#100e14', '#1a171f', '#25212b', '#322c39', '#413949', '#52485b', '#655a6e'],
    mountain: ['#140c0e', '#221416', '#331e1e', '#472a26', '#5d3830', '#764a3c', '#925e4a', '#b07a5e'],
    liquid:   ['#2e0602', '#5a1004', '#8e2006', '#c43c0a', '#ea6612', '#fb9a26', '#ffd050', '#fff4a8'],
    forest:   ['#161012', '#22191a', '#302322', '#3f2e2b', '#503b36'],
    sky: '#f08040',
  },
  toxic: {
    ground:   ['#1c1026', '#2a1838', '#3a224a', '#4c2d5c', '#5f3a6e', '#744982', '#8b5c96'],
    rough:    ['#1a0f22', '#271632', '#361f43', '#472954', '#593466', '#6d4278', '#83548c'],
    rock:     ['#121a20', '#1b262e', '#26343e', '#33444f', '#425662', '#546a76', '#69808b'],
    mountain: ['#10161c', '#18222a', '#22303a', '#2e404c', '#3c5260', '#4e6776', '#647f8e', '#7e9aa8'],
    liquid:   ['#0c1c06', '#16340a', '#22520e', '#327414', '#4a9a1c', '#6ec02c', '#a2e250', '#dcff96'],
    forest:   ['#24082a', '#3e1046', '#5c1a64', '#7e2a84', '#a43ea4', '#ca5cc0', '#ec88da'],
    sky: '#c080e0',
  },
  ashen: {
    ground:   ['#180e10', '#261618', '#36201e', '#472b26', '#5a372e', '#6f4537', '#865643'],
    rough:    ['#160d0f', '#231416', '#321d1c', '#422723', '#53322b', '#674034', '#7c503f'],
    rock:     ['#141117', '#1f1a22', '#2b2430', '#39303f', '#483d4f', '#5a4d61', '#6d5f74'],
    mountain: ['#120b0d', '#1e1214', '#2c1a1c', '#3d2424', '#51302e', '#683e3a', '#814f48', '#9e6458'],
    liquid:   ['#2e0602', '#5a1004', '#8e2006', '#c43c0a', '#ea6612', '#fb9a26', '#ffd050', '#fff4a8'],
    forest:   ['#180e10', '#261618', '#36201e', '#472b26', '#5a372e'],
    sky: '#e06050',
  },
});

/** Stained-ground ramp: biome ground tinted towards the crystal colour. */
export function stainRamp(biomeKey, crystalKey) {
  const g = BIOME_PALETTES[biomeKey].ground;
  const c = CRYSTAL_RAMPS[crystalKey];
  return g.map((col, i) => mixHex(col, c[Math.min(c.length - 1, Math.max(0, i - 1))], 0.32));
}

/** UI colours: dark gunmetal with amber and cyan accents. */
export const UI_COLORS = Object.freeze({
  void: '#06070a',
  bg: '#0c0f14',
  plateDark: '#161b22',
  plate: '#232a33',
  plateMid: '#2f3842',
  plateLight: '#46525f',
  edgeLight: '#6d7b88',
  edgeDark: '#080a0e',
  screen: '#071014',
  screenLine: '#0e2128',
  amber: '#f2b544',
  amberDim: '#9a6c22',
  amberDark: '#4e3510',
  cyan: '#5fd6ea',
  cyanDim: '#2a7a8a',
  green: '#6ee26a',
  greenDim: '#2e7a2c',
  yellow: '#f2dc4a',
  red: '#ec4a38',
  redDim: '#7a2018',
  white: '#f2f4f0',
  grey: '#8a949e',
  text: '#e8e2d0',
});

/** Mid-tone colour of each team (minimap pixels, labels). */
export function teamColor(key, shade = 4) {
  const r = TEAM_RAMPS[key] || TEAM_RAMPS.blue;
  return r[Math.min(r.length - 1, shade)];
}
