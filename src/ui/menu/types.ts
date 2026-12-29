import type { ChatController } from '../../features/chat/core/chat-controller';
export type ModeId = 'ffa' | '2v2' | '3v3';
export type Scoring = 'points' | 'wins';
export type BotLevel = 'easy' | 'normal' | 'hard';
export interface Settings {
  mode: ModeId;
  size: number;
  scoring: Scoring;
  goal: number;
  theme: number;
  fill: boolean;
}
export interface Seat {
  kind: 'human' | 'bot';
  name: string;
  level?: BotLevel;
  me?: boolean;
  host?: boolean;
  score?: number | null;
}
export interface LobbyView {
  local?: boolean;
  offlineNote?: boolean;
  isHost: boolean;
  phase: string;
  code: string;
  settings: Settings;
  seats: (Seat | null)[];
}
export interface Queue {
  mode: ModeId;
  scoring?: Scoring;
  count?: number;
  size?: number;
  since?: number;
  connecting?: boolean;
  failed?: boolean;
}
export interface PickPlayer {
  name: string;
  hero: string | null;
  score: number | null;
  bot: boolean | number;
  me: boolean;
  color: number;
  team: number;
  gone?: boolean;
  ready?: boolean;
  turn?: boolean;
  skin?: string | null;
}
export interface HeroView {
  online: boolean;
  team: boolean;
  players: PickPlayer[];
  round?: number;
  goal?: number;
  scoring?: Scoring;
  phase?: string;
  isHost?: boolean;
  timeLeft?: number | null;
}
export interface ResultRow {
  name: string;
  me: boolean;
  hero: string;
  score: number;
  add: number;
  kills: number;
  dmg: number;
  color: number;
  team: number;
  bot: boolean;
}
export interface ResultView {
  final: boolean;
  mine: boolean;
  team: boolean;
  scoring?: Scoring;
  winName: string;
  winTeam: number;
  myTeam: number;
  goal: number;
  round: number;
  players: ResultRow[];
}
export type Binds = Record<string, [string, string]>;
export interface Prefs {
  name: string;
  hero: string;
  sound: 'on' | 'off';
  gfx: 'auto' | 'high' | 'low';
  volume: number;
  dmgText: 'on' | 'off';
  shake: 'on' | 'off';
  mode: ModeId;
  scoring: Scoring;
  binds: Binds;
  skins: Record<string, string>;
}
export interface GameState {
  ready: boolean;
  chat: ChatController<any> | null;
  screen: 'none' | 'menu' | 'hero' | 'pause' | 'result';
  modal: null | 'search' | 'lobby' | 'join' | 'settings' | 'patch';
  online: number | null;
  img: Record<string, string>;
  S: Prefs;
  lobby: LobbyView | null;
  queue: Queue | null;
  hero: HeroView | null;
  heroView: string | null;
  result: ResultView | null;
  toast: { text: string; id: number } | null;
}
export interface Api {
  openSearch(): void;
  search(mode: ModeId, scoring?: Scoring): void;
  cancelSearch(): void;
  closeModal(): void;
  openBots(): void;
  openPatch(): void;
  openLobby(): void;
  createRoom(mode: ModeId): void;
  joinRoom(code: string): void;
  settings(patch: Partial<Settings>): void;
  seat(i: number, what: 'bot' | 'open' | 'move', level?: BotLevel): void;
  startLobby(): void;
  leaveLobby(): void;
  previewHero(h: string | null): void;
  pickHero(h: string): void;
  pickSkin(hero: string, skin: string): void;
  ready(): void;
  demo(k: string): void;
  fight(): void;
  leaveMatch(): void;
  resume(): void;
  next(): void;
  lab(fromLobby?: boolean): void;
  admin(): void;
  openSettings(): void;
  setName(name: string): void;
  applySettings(draft: Prefs): void;
  captureKey(fn: ((code: string) => void) | null): void;
}
