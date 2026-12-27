// Плашка над головой показывает один статус — по приоритету: контроль → ограничения → усиления и метки → гекс под ногами.
export function statusLabel(u) {
  if (u.sleep > 0) return 'Сон';
  if (u.stun > 0) return u.ice ? 'Лёд' : u.lift > 0 ? 'Невесомость' : 'Оглушение';
  if (u.fear > 0) return 'Страх';
  if (u.root > 0) return 'Обездвижен';
  if (u.sil > 0) return 'Немота';
  if (u.disarm > 0) return 'Без атаки';
  if (u.blind > 0) return 'Слепота';
  if (u.confuse > 0) return 'Путаница';
  if (u.slowT > 0 && u.slowM < 0.75) return 'Замедление';
  if (u.anchor > 0) return 'Стойкость';
  if (u.shield > 0) return `Щит ${Math.ceil(u.shield)}`;
  if (u.prey > 0) return 'Добыча';
  if (u.toxin > 0) return `Яд ×${u.toxin}`;
  if (u.bleed > 0) return 'Кровотечение';
  if (u.vuln > 0) return 'Хрупкий';
  if (u.wet > 0) return 'Мокрый';
  if (u.hz === 'lava') return 'В лаве';
  if (u.hz === 'water') return 'В воде';
  return '';
}
