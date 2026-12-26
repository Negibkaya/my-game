import { Rig as BaseRig } from './rig/rig.js';
import { NimbaRig } from './nimba/rig.js';
import { SPEC } from './heroes/index.js';

// у Нимба собственный риг и анимации
export function Rig(id) {
  return id.startsWith('nim') ? new NimbaRig(id) : new BaseRig(id);
}
export const heroIds = Object.keys(SPEC);
