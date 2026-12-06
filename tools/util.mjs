import { SKILLS } from '../src/data/skills.js';
import { CLASSES } from '../src/data/classes.js';
export const skillsFor = (g) => CLASSES[g.player.classId].skills.filter((id) => SKILLS[id].target === 'self');
