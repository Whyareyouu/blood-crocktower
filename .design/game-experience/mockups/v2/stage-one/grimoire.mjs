// Открытые вымышленные данные отдельного макета Рассказчика, не проекция партии.
const roles = [
  ['Смотритель воронов', 'Смотритель воронов', 'Добрая', ''],
  ['Гадалка', 'Гадалка', 'Добрая', 'Отравлена'],
  ['Отравитель', 'Отравитель', 'Злая', ''],
  ['Бес', 'Бес', 'Злая', ''],
  ['Пьяница', 'Библиотекарь', 'Добрая', 'Пьян'],
  ['Монах', 'Монах', 'Добрая', 'Ожидаем выбор'],
  ['Девственница', 'Девственница', 'Добрая', 'Способность использована'],
  ['Дворецкий', 'Дворецкий', 'Добрая', 'Хозяин: №1 · Алексей'],
  ['Повар', 'Повар', 'Добрая', ''],
  ['Солдат', 'Солдат', 'Добрая', ''],
];

export const renderGrimoire = (container, players) => {
  const list = document.createElement('ul');
  list.className = 'secret-players';
  for (const [index, player] of players.entries()) {
    const [role, shown, side, effect] = roles[index] ?? ['Роль не назначена', '—', '—', ''];
    const item = document.createElement('li');
    item.className = 'secret-player';
    const name = document.createElement('strong');
    name.textContent = `№${index + 1} · ${player.name}`;
    const character = document.createElement('p');
    character.className = side === 'Злая' ? 'evil-role' : 'good-role';
    character.textContent = side === '—' ? role : `${role} · ${side} сторона`;
    const shownRole = document.createElement('p');
    shownRole.textContent = `Игрок видит: ${shown}`;
    const state = document.createElement('p');
    state.className = 'fine';
    state.textContent = `${player.dead ? 'Мёртв' : 'Жив'}${effect ? ` · ${effect}` : ''}`;
    item.append(name, character, shownRole, state);
    list.append(item);
  }
  container.append(list);
  for (const [title, text] of [
    [
      'Ночные напоминания',
      'Гадалка отравлена. При разрешении её выбора проверьте выдаваемую информацию. Смерти до рассвета видны только Рассказчику.',
    ],
    [
      'Информация и блефы',
      'Блефы Демона: Прачка, Следователь, Убийца. Пьяница видит Библиотекаря; настоящая роль не передаётся ему.',
    ],
  ]) {
    const details = document.createElement('details');
    details.className = 'grimoire-details';
    const summary = document.createElement('summary');
    summary.textContent = title;
    const body = document.createElement('p');
    body.textContent = text;
    details.append(summary, body);
    container.append(details);
  }
};
