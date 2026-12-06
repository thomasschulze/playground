// Unit order vocabulary (sim-internal; `unit.order.type`). Orders are what a unit is
// currently doing; commands (data/protocol.js COMMAND) are what a player asked for.
// Values match the corresponding COMMAND strings where a command maps to an order.

export const ORDER = Object.freeze({
  MOVE: 'move',
  ATTACK: 'attack',
  ATTACK_MOVE: 'attackMove',
  ENTER: 'enter',
  DEPLOY: 'deploy',
  HARVEST: 'harvest',
});
