import { FX } from '../engine/fx/fx.js';
import { scene, cam, canvas } from './render/stage.js';
import { HEROES } from '../content/heroes/index.js';
import { Input } from '../engine/input/input.js';
import { UI } from '../ui/hud/hud.js';
import { S } from './config/settings.js';
import { Net } from '../services/net/net-client.js';
import { NetClock } from '../services/net/net-clock.js';
import { NetStats } from '../services/net/net-stats.js';

export const fx = new FX(scene);
fx.cam = cam;
fx.colors = u => HEROES[u.hero].c;
export const input = new Input(canvas);
export const ui = new UI(document.getElementById('ui'), S);
export const pressQ = [];
export const hbufs = new Map();
export const ZERO_F = { mx: 0, mz: 0, ax: 0, az: 0, a: 0, press: null };
export const net = new Net();
export const NET = {
  mode: 'offline',
  myId: null,
  code: '',
  isHost: false,
  players: [],
  tick: 0,
  q: [],
  last: [],
  acc: 0,
  starve: 0,
  sent: null,
  sentAt: 0,
  mySlot: 0,
  inQueue: false,
  acked: false,
  roomSt: null,
  stats: { stalls: 0, maxQ: 0, skipped: 0 },
};
export const clock = new NetClock();
export const perf = new NetStats();
