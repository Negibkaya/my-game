/** Боец на арене. */
import { HEROES } from '../../content/heroes/index.js';
import { SPEED } from './constants.js';

export class Unit {
  constructor(o) {
    Object.assign(
      this,
      {
        hp: 20,
        max: 20,
        x: 0,
        z: 0,
        y: 0,
        vy: 0,
        vx: 0,
        vz: 0,
        mvx: 0,
        mvz: 0,
        face: 0,
        r: 0.5,
        mx: 0,
        mz: 0,
        ax: 0,
        az: 1,
        stun: 0,
        root: 0,
        sil: 0,
        disarm: 0,
        slowT: 0,
        slowM: 1,
        hasteT: 0,
        hasteM: 1,
        shock: 0,
        burn: 0,
        frost: 0,
        lift: 0,
        liftMax: 1,
        rotT: 0,
        invis: 0,
        reveal: 0,
        invuln: 0,
        reflect: 0,
        flash: 0,
        portT: 0,
        doubleT: 0,
        eggT: 0,
        atkN: 0,
        atkReset: 0,
        sleep: 0,
        confuse: 0,
        ninet: 0,
        mood: 0,
        cd: { A: 0, Q: 0, E: 0, F: 0, R: 0, B: 0 },
        recast: {},
        hist: [],
        charge: 0,
        coy: 0,
        kills: 0,
        dmgDone: 0,
        falling: false,
        dead: false,
        wants: {},
        buf: null,
        act: null,
      },
      o,
    );
    this.kit = HEROES[this.hero].kit;
    this.hp = this.max = HEROES[this.hero].hp || 54;
    this.speed = SPEED * (HEROES[this.hero].speed || 1);
  }
  get busy() {
    return this.casting || this.channel;
  }
}
