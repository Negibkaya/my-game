import { Rig as BaseRig } from './rig/rig.js';
import { NimbaRig } from './nimba/rig.js';
import { SPEC } from './heroes/index.js';
import { skinKey } from '../../content/skins.js';

// у Нимба собственный риг и анимации
export function Rig(id, skin) {
  return id.startsWith('nim') ? new NimbaRig(id) : new BaseRig(id, skinKey(id, skin));
}
export const heroIds = Object.keys(SPEC).filter(k => !k.includes('@'));
