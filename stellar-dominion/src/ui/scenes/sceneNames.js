// Scene identifiers and the parameter object each scene expects from `scenes.go(name, params)`.

/** Registered scene names. */
export const SCENE = Object.freeze({
  TITLE: 'title',
  GALAXY: 'galaxy',
  BRIEFING: 'briefing',
  LANDING: 'landing',
  GAME: 'game',
  DEBRIEF: 'debrief',
  MISSION_SELECT: 'missionSelect',
  OPTIONS: 'options',
  HELP: 'help',
  CREDITS: 'credits',
  ENDING: 'ending',
});

/**
 * @typedef {typeof SCENE[keyof typeof SCENE]} SceneName
 * @typedef {{missionId:number}} MissionParams          briefing, landing, game
 * @typedef {{back:SceneName}} InfoParams                options, help, credits: scene to return to
 * @typedef {object} DebriefParams
 * @property {number} missionId
 * @property {boolean} won
 * @property {import('../../data/readModel.js').PlayerStats} stats  world.stats[player] at mission end
 * @property {number} rating     1..3 stars (missionRating.js)
 * @property {number} time       mission duration in seconds
 * @property {string} reason     loss reason ('' when won)
 */
