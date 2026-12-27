// Боевая симуляция. Ничего не знает о графике: все визуальные вызовы идут через this.fx.

import { CFG } from '../balance/balance.js';
import { Unit } from './unit.js';
import { statusesMethods } from './systems/statuses.js';
import { statesMethods } from './systems/states.js';
import { abilitiesMethods } from './systems/abilities.js';
import { entitiesMethods } from './systems/entities.js';
import { castingMethods } from './systems/casting.js';
import { simulationMethods } from './systems/simulation.js';
import { mapMethods } from '../maps/world-map.js';

export const noFx = () => {
  const p = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : p), apply: () => p, set: () => true });
  return p;
};

export class World {
  constructor({ arena, fx, rnd = Math.random }) {
    Object.assign(this, {
      arena,
      fx: fx || noFx(),
      rnd,
      units: [],
      projs: [],
      zones: [],
      areas: [],
      walls: [],
      portals: [],
      props: [],
      timers: [],
      mapId: null,
      ev: null,
      strikes: [],
      twisters: [],
      wind: null,
      kbScale: 1,
      time: 0,
      live: false,
      onKill: () => {},
      slow: 1,
      runeN: 0,
      atk: 0,
      atkSeq: 0,
      runeNext: CFG.runes.first,
    });
  }
  add(o) {
    const u = new Unit(o);
    u.team ??= o.own ? o.own.team : this.units.length;
    this.units.push(u);
    return u;
  }
  // союзники (в т.ч. сам герой и его клоны) не получают урон, контроль и отброс друг от друга
  ally(a, b) {
    return !!a && !!b && (a.own || a).team === (b.own || b).team;
  }
  alive() {
    return this.units.filter(u => !u.dead && !u.own);
  }
  foes(u) {
    const s = u.own || u;
    return this.units.filter(t => !t.dead && !t.own && t.team !== s.team);
  }
  delay(t, fn) {
    this.timers.push({ t, fn });
  }
  every(n, dt, fn) {
    for (let i = 0; i < n; i++) this.delay(i * dt, () => fn(i));
  }
}

Object.assign(World.prototype, statusesMethods, statesMethods, abilitiesMethods, entitiesMethods, castingMethods, simulationMethods, mapMethods);
export { ULT_AT, SPEED, KD, FALL_DEATH, RUNE_FIRST, RUNE_EVERY, RUNE_HP, RUNE_HEAL, RUNE_DOUBLE_T } from './constants.js';
export { segCross } from './geometry.js';
export { Unit } from './unit.js';
