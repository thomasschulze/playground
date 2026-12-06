// Read-model types: the shapes the simulation exposes through SimulationApi (CONTRACT.md §2).
// Types only – this module has no runtime content. Other layers import these via
// `import('../data/readModel.js').UnitView` in JSDoc so they never need to know sim classes.
// The objects behind these views are live sim objects: read them, never write them.

/**
 * @typedef {object} UnitView
 * @property {number} id
 * @property {string} type          key of UNITS
 * @property {number} owner         player index (or NEUTRAL)
 * @property {'unit'} kind
 * @property {number} x             tile coords, centre (fractional)
 * @property {number} y
 * @property {number} z             altitude (0 ground, ≥1 air)
 * @property {number} facing        body heading in radians (0 = east, π/2 = south)
 * @property {number} turretFacing  radians
 * @property {number} hp
 * @property {number} maxHp
 * @property {boolean} moving
 * @property {number} animTime      seconds of accumulated movement animation
 * @property {number} fireFlash     >0 while the muzzle flash shows
 * @property {number} targetId      current weapon target id or 0
 * @property {number} squad         infantry figures drawn per unit
 * @property {number} cargoFill     harvester load 0..1
 * @property {boolean} harvesting
 * @property {boolean} submerged    beast below the surface
 * @property {string} state         'idle'|'move'|'attack'|'harvest'|'unload'|'land'|'ascend' …
 * @property {number} rank          veterancy 0..2 stars
 */

/**
 * @typedef {object} BuildingView
 * @property {number} id
 * @property {string} type          key of BUILDINGS
 * @property {number} owner
 * @property {'building'} kind
 * @property {number} tx            top-left tile
 * @property {number} ty
 * @property {number} w             footprint in tiles
 * @property {number} h
 * @property {number} x             footprint centre (tile coords)
 * @property {number} y
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} buildProgress 0..1 (construction animation)
 * @property {number} turretFacing  radians
 * @property {number} fireFlash
 * @property {boolean} producing    a production structure is working on its queue
 * @property {boolean} powered      false during low power
 * @property {boolean} repairing
 * @property {number|null} docked   id of the harvester at the dock / unit on the pad
 */

/** @typedef {UnitView|BuildingView} Entity */

/**
 * One sidebar entry (SimulationApi.buildOptions).
 * @typedef {object} BuildOption
 * @property {string} item
 * @property {import('./protocol.js').Category} category
 * @property {string} name
 * @property {number} cost
 * @property {boolean} prerequisitesMet  all required structures are owned
 * @property {string[]} missing          required structure types not yet owned
 * @property {boolean} canQueue          a BUILD command would be accepted now
 * @property {import('./protocol.js').BlockedBy|null} blockedBy why canQueue is false
 * @property {number} queued             copies of this item in its queue
 * @property {number} progress           0..1 for the item currently in production
 * @property {boolean} ready             structure finished, waiting for placement
 * @property {boolean} paused
 */

/**
 * Per-player statistics (SimulationApi.stats[player]); also the debrief payload.
 * @typedef {object} PlayerStats
 * @property {number} unitsBuilt
 * @property {number} unitsLost
 * @property {number} unitsKilled
 * @property {number} buildingsBuilt
 * @property {number} buildingsLost
 * @property {number} buildingsKilled
 * @property {number} harvested         credits earned by harvesting
 */

/**
 * @typedef {object} PlayerView
 * @property {number} index
 * @property {string} name
 * @property {string} faction
 * @property {string} color
 * @property {boolean} isHuman
 * @property {number} team
 * @property {number} credits
 * @property {number} storage
 * @property {number} powerProduced
 * @property {number} powerUsed
 * @property {boolean} hasRadar
 * @property {boolean} defeated
 * @property {{explored:Uint8Array, visible:Uint8Array, version:number}} fog
 */

/**
 * @typedef {object} MissionView
 * @property {string} id
 * @property {string} title
 * @property {{text:string, done:boolean}[]} objectives
 * @property {number|null} timer                         survive countdown in seconds
 * @property {{harvested:number, goal:number}|null} progress harvest objective
 * @property {import('./protocol.js').MissionStatus} status
 */

/** Rectangle in tile coordinates (fractional). @typedef {{x:number, y:number, w:number, h:number}} TileRect */
/** Rectangle in pixels. @typedef {{x:number, y:number, w:number, h:number}} ScreenRect */

export {};
