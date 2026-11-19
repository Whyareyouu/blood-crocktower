const params = new URLSearchParams(location.search);
const isNewPlayer = params.get('state') === 'empty';
const scripts = {
  tb: {
    name: 'Тучи сгущаются',
    level: 'Первое знакомство',
    roles: [['Повар', 'Эмпат'], ['Дворецкий', 'Пьяница'], ['Барон', 'Отравитель'], ['Бес']],
  },
  snv: {
    name: 'Секты и Вистерии',
    level: 'Информация и обман',
    roles: [
      ['Художник', 'Часовщик'],
      ['Цирюльник', 'Олух'],
      ['Цереновус', 'Злой близнец'],
      ['Фан Гу', 'Но Даши'],
    ],
  },
  bmr: {
    name: 'Восход кровавой луны',
    level: 'Жизнь и смерть',
    roles: [
      ['Горничная', 'Придворный'],
      ['Наёмник', 'Безумец'],
      ['Ассасин', 'Адвокат дьявола'],
      ['По', 'Пукка'],
    ],
  },
};
const types = [
  { id: 'townsfolk', name: 'Горожане', side: 'Добро', wins: 15 },
  { id: 'outsider', name: 'Чужаки', side: 'Добро', wins: 4 },
  { id: 'minion', name: 'Приспешники', side: 'Зло', wins: 4 },
  { id: 'demon', name: 'Демоны', side: 'Зло', wins: 2 },
];
const typeSequence = Array.from({ length: 4 }, (_, round) => [
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  ...(round < 3 ? [1] : []),
  2,
  ...(round < 3 ? [2] : []),
  3,
]).flat();
const typeCounts = [0, 0, 0, 0];
const games = isNewPlayer
  ? []
  : typeSequence.map((type, index) => {
      const script =
        index < 30 ? ['tb', 'snv', 'bmr'][index % 3] : index < 38 ? ['tb', 'snv'][index % 2] : 'tb';
      const count = typeCounts[type]++;
      const date = new Date(Date.UTC(2026, 10, 19 - Math.floor(index * 1.4), 16));
      return {
        id: index + 1,
        date,
        script,
        type,
        character: scripts[script].roles[type][count % scripts[script].roles[type].length],
        mode: script === 'tb' && index % 2 ? 'auto' : 'human',
        win: (count * 5 + 2) % [24, 7, 7, 4][type] < types[type].wins,
      };
    });
const filters = ['period', 'script', 'mode'].map((id) => document.getElementById(id));
const tabs = [...document.querySelectorAll('[role="tab"]')];
const dialog = document.querySelector('#profile-dialog');
const form = document.querySelector('#profile-form');
const editButton = document.querySelector('#edit-profile');
const resultDialog = document.querySelector('#result-dialog');
const photo = document.querySelector('#photo');
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Moscow',
});
const numberFormat = new Intl.NumberFormat('ru-RU');
let shown = 8;
let profile = {
  name: 'Алексей',
  gender: 'unspecified',
  bio: 'Днём ищу Демона. Ночью надеюсь дожить до утра.',
  photo: '',
};
let draftPhoto = '';
let resultTrigger;

const createText = (tag, value, className) => {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
};

const icon = (id) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
};

const rate = (selection) =>
  selection.length
    ? `${Math.round((selection.filter((game) => game.win).length / selection.length) * 100)}%`
    : '—';

const selectGames = () =>
  games.filter((game) => {
    const [period, script, mode] = filters.map((filter) => filter.value);
    const start =
      period === 'week' ? Date.UTC(2026, 10, 13) : period === 'month' ? Date.UTC(2026, 10, 1) : 0;
    return (
      game.date.getTime() >= start &&
      (script === 'all' || script === game.script) &&
      (mode === 'all' || mode === game.mode)
    );
  });

const appendStatsRow = (container, label, selection, type) => {
  const row = document.createElement('tr');
  const name = document.createElement('td');
  const text = createText('span', '', 'type-name');
  text.dataset.team = types[type].id;
  const mark = createText('span', '', 'type-mark');
  mark.setAttribute('aria-hidden', 'true');
  text.append(mark, createText('span', label));
  name.append(text);
  row.append(
    name,
    createText('td', numberFormat.format(selection.length)),
    createText('td', numberFormat.format(selection.filter((game) => game.win).length)),
    createText('td', rate(selection)),
  );
  container.append(row);
};

const showResult = (game, trigger) => {
  resultTrigger = trigger;
  const body = document.querySelector('#result-body');
  const outcome = createText(
    'h3',
    game.win ? 'Победа' : 'Поражение',
    game.win ? 'outcome win' : 'outcome',
  );
  const list = document.createElement('dl');
  const winningSide = game.win ? types[game.type].side : game.type < 2 ? 'Зло' : 'Добро';
  for (const [name, value] of [
    ['Дата', dateFormat.format(game.date)],
    ['Сценарий', scripts[game.script].name],
    ['Ведение', game.mode === 'human' ? 'Человек-Рассказчик' : 'Автоматическое'],
    ['Ваш персонаж', game.character],
    ['Итоговая сторона', types[game.type].side],
    ['Победившая сторона', winningSide],
  ])
    list.append(createText('dt', name), createText('dd', value));
  body.replaceChildren(outcome, list);
  resultDialog.showModal();
};

const renderHistory = (selection) => {
  const list = document.querySelector('#history-list');
  list.replaceChildren();
  for (const game of selection.slice(0, shown)) {
    const row = createText('article', '', 'history-row');
    const date = createText('time', dateFormat.format(game.date));
    date.dateTime = game.date.toISOString();
    const script = createText('div', scripts[game.script].name);
    script.append(
      createText('small', game.mode === 'human' ? 'Человек-Рассказчик' : 'Автоматическое ведение'),
    );
    const role = createText('div', '', 'history-role');
    role.append(
      createText('strong', game.character),
      createText('small', `Итоговая сторона: ${types[game.type].side.toLocaleLowerCase('ru-RU')}`),
    );
    const outcome = createText('span', '', game.win ? 'outcome win' : 'outcome');
    outcome.append(
      icon(game.win ? 'check' : 'close'),
      createText('span', game.win ? 'Победа' : 'Поражение'),
    );
    const button = createText('button', '', 'icon-button');
    button.type = 'button';
    button.setAttribute(
      'aria-label',
      `Открыть итог партии от ${dateFormat.format(game.date)} — ${scripts[game.script].name}`,
    );
    button.append(icon('arrow'));
    button.addEventListener('click', () => showResult(game, button));
    row.append(date, script, role, outcome, button);
    list.append(row);
  }
  document.querySelector('#history-count').textContent =
    `Показано ${Math.min(shown, selection.length)} из ${selection.length}`;
  document.querySelector('#history-empty').hidden = selection.length > 0;
  document.querySelector('#load-more').hidden = selection.length <= shown;
};

const render = () => {
  const selection = selectGames();
  const wins = selection.filter((game) => game.win).length;
  for (const element of document.querySelectorAll('[data-has-games]'))
    element.hidden = selection.length === 0;
  document.querySelector('#stats-empty').hidden = selection.length > 0 || isNewPlayer;
  document.querySelector('#new-player').hidden = !isNewPlayer;
  document.querySelector('#total').textContent = numberFormat.format(selection.length);
  document.querySelector('#wins').textContent = numberFormat.format(wins);
  document.querySelector('#losses').textContent = numberFormat.format(selection.length - wins);
  document.querySelector('#winrate').textContent = rate(selection);
  document.querySelector('.ring-value').style.strokeDasharray =
    `${selection.length ? (wins / selection.length) * 100 : 0} 100`;
  const rows = document.querySelector('#type-rows');
  rows.replaceChildren();
  types.forEach((type, index) =>
    appendStatsRow(
      rows,
      type.name,
      selection.filter((game) => game.type === index),
      index,
    ),
  );
  const cards = document.querySelector('#scenario-cards');
  cards.replaceChildren();
  for (const [id, script] of Object.entries(scripts)) {
    if (filters[1].value !== 'all' && filters[1].value !== id) continue;
    const subset = selection.filter((game) => game.script === id);
    const card = createText('article', '', 'scenario-card panel');
    const result = createText('div', '', 'scenario-result');
    result.append(
      createText('strong', rate(subset)),
      createText('span', `Партий: ${subset.length}`),
    );
    card.append(
      createText('p', script.level, 'eyebrow'),
      createText('h3', script.name),
      result,
      createText(
        'p',
        `Победы: ${subset.filter((game) => game.win).length} · Поражения: ${subset.filter((game) => !game.win).length}`,
      ),
    );
    cards.append(card);
  }
  const characters = document.querySelector('#character-rows');
  characters.replaceChildren();
  for (const character of new Set(selection.map((game) => game.character))) {
    const subset = selection.filter((game) => game.character === character);
    appendStatsRow(characters, character, subset, subset[0].type);
  }
  renderHistory(selection);
  document.querySelector('#filter-status').textContent =
    `Найдено партий: ${selection.length}. Доля побед: ${rate(selection)}.`;
};

const changeTab = (target) => {
  for (const tab of tabs) {
    const selected = tab === target;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
  }
};

const setAvatar = (element, url) => {
  const image = element.querySelector('img');
  const art = element.querySelector(':scope > svg');
  image.hidden = !url;
  art.toggleAttribute('hidden', Boolean(url));
  if (url) image.src = url;
  else image.removeAttribute('src');
};

const updateCount = () => {
  document.querySelector('#bio-count').textContent = `${form.elements.bio.value.length} / 300`;
};

const openProfile = () => {
  form.elements.username.value = profile.name;
  form.elements.gender.value = profile.gender;
  form.elements.bio.value = profile.bio;
  draftPhoto = profile.photo;
  photo.value = '';
  document.querySelector('#photo-error').textContent = '';
  document.querySelector('#name-error').textContent = '';
  form.elements.username.removeAttribute('aria-invalid');
  document.querySelector('#save-status').textContent = '';
  setAvatar(document.querySelector('.avatar-edit'), draftPhoto);
  updateCount();
  dialog.showModal();
};

const saveProfile = (event) => {
  event.preventDefault();
  const name = form.elements.username.value.trim();
  if (name.length < 2 || name.length > 32) {
    document.querySelector('#name-error').textContent = 'Введите имя от 2 до 32 символов.';
    form.elements.username.setAttribute('aria-invalid', 'true');
    form.elements.username.focus();
    return;
  }
  if (profile.photo && profile.photo !== draftPhoto) URL.revokeObjectURL(profile.photo);
  profile = {
    name,
    gender: form.elements.gender.value,
    bio: form.elements.bio.value.trim(),
    photo: draftPhoto,
  };
  document.querySelector('#profile-name').textContent = profile.name;
  document.querySelector('#profile-bio').textContent = profile.bio;
  document.querySelector('#profile-bio').hidden = !profile.bio;
  document.querySelector('[data-initial]').textContent = profile.name[0].toLocaleUpperCase('ru-RU');
  setAvatar(document.querySelector('.profile-avatar'), profile.photo);
  dialog.close();
  document.querySelector('#save-status').textContent =
    'Профиль обновлён в макете. Изменения действуют до перезагрузки страницы.';
};

const changePhoto = () => {
  const file = photo.files[0];
  if (!file) return;
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  ) {
    document.querySelector('#photo-error').textContent =
      'Выберите JPG, PNG или WebP размером до 5 МБ.';
    photo.value = '';
    return;
  }
  document.querySelector('#photo-error').textContent = '';
  if (draftPhoto && draftPhoto !== profile.photo) URL.revokeObjectURL(draftPhoto);
  draftPhoto = URL.createObjectURL(file);
  setAvatar(document.querySelector('.avatar-edit'), draftPhoto);
};

for (const tab of tabs) {
  tab.addEventListener('click', () => changeTab(tab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    changeTab(tabs[index]);
    tabs[index].focus();
  });
}
for (const filter of filters)
  filter.addEventListener('change', () => {
    shown = 8;
    render();
  });
for (const button of document.querySelectorAll('[data-reset]'))
  button.addEventListener('click', () => {
    for (const filter of filters) filter.value = 'all';
    shown = 8;
    render();
    filters[0].focus();
  });
document.querySelector('#load-more').addEventListener('click', () => {
  const nextIndex = shown;
  shown += 8;
  renderHistory(selectGames());
  document.querySelectorAll('.history-row button')[nextIndex]?.focus();
});
editButton.addEventListener('click', openProfile);
form.addEventListener('submit', saveProfile);
form.elements.bio.addEventListener('input', updateCount);
form.elements.username.addEventListener('input', () => {
  form.elements.username.removeAttribute('aria-invalid');
  document.querySelector('#name-error').textContent = '';
});
document.querySelector('#choose-photo').addEventListener('click', () => photo.click());
photo.addEventListener('change', changePhoto);
for (const button of document.querySelectorAll('[data-close]'))
  button.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  if (draftPhoto && draftPhoto !== profile.photo) URL.revokeObjectURL(draftPhoto);
  editButton.focus();
});
document.querySelector('#close-result').addEventListener('click', () => resultDialog.close());
resultDialog.addEventListener('close', () => resultTrigger?.focus());
if (isNewPlayer)
  for (const element of document.querySelectorAll('.other-participation strong'))
    element.textContent = '0 партий';
render();
if (params.get('tab') === 'history') changeTab(tabs[1]);
if (params.get('modal') === 'edit') openProfile();
