/** Деревья и ящики: количество, награды, мина. Все крутилки — здесь. */
export const LOOT = {
  crates: [5, 6], // сколько на карте: от и до
  trees: [8, 12],
  decor: [3, 4], // камни, кусты и прочее
  treeHeal: 2, // HP тому, кто добил дерево
  potionLife: 20, // сколько зелье ждёт, пока его подберут
  heal: 5,
  haste: { mul: 1.3, t: 5 },
  invisT: 3,
  cdCut: 3, // на столько секунд сокращаются перезарядки Q/E/F/R/B
  mine: { dmg: 4, kb: 2.6, delay: 0.55 },
};

// шансы содержимого ящика (сумма = 1)
const TABLE = [
  ['nothing', 0.12],
  ['mine', 0.2],
  ['heal', 0.2],
  ['haste', 0.16],
  ['invis', 0.16],
  ['cd', 0.16],
];

export function rollLoot(r) {
  for (const [kind, chance] of TABLE) if ((r -= chance) < 0) return kind;
  return 'nothing';
}

export const isTree = kind => kind === 'tree' || kind === 'oak' || kind === 'dead';
