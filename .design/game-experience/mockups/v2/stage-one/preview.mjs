const params = new URLSearchParams(location.search);
const byId = (id) => document.getElementById(id);
const screen = ['catalog', 'player', 'spectator', 'grimoire'].includes(params.get('screen'))
  ? params.get('screen')
  : 'catalog';
const state = ['normal', 'loading', 'empty', 'error', 'paused', 'night', 'voting'].includes(
  params.get('state'),
)
  ? params.get('state')
  : 'normal';
const count = [5, 10, 15, 20].includes(Number(params.get('count')))
  ? Number(params.get('count'))
  : 10;
const watch = params.get('tab') === 'watch';
const names = [
  'Алексей',
  'Мария',
  'Ворон',
  'Лиса',
  'Иван',
  'Тень',
  'Ольга',
  'Север',
  'Мира',
  'Филин',
  'Рябина',
  'Пилигрим',
  'Соня',
  'Ясень',
  'Сова',
  'Искра',
  'Лист',
  'Кедр',
  'Луна',
  'Ветер',
];
const players = names.slice(0, count).map((name, index) => ({
  name: params.get('long') === '1' ? `${name}_ОченьДлинноеИмяБезПробелов_ВранскийЛес` : name,
  dead: index === 6 || index === 8,
}));
const announce = (message) => {
  byId('feedback').textContent = message;
};

byId('screen').value = screen;
byId('state').value = state;
byId('count').value = String(count);
byId('long').checked = params.get('long') === '1';
byId('text').checked = params.get('text') === '1';
document.documentElement.classList.toggle('large-text', byId('text').checked);
byId('demo-controls').addEventListener('submit', (event) => {
  event.preventDefault();
  const next = new URLSearchParams(new FormData(event.currentTarget));
  if (watch) next.set('tab', 'watch');
  location.search = next.toString();
});

const renderCatalog = () => {
  byId('catalog').hidden = false;
  byId(watch ? 'watch-tab' : 'play-tab').setAttribute('aria-current', 'page');
  const rooms = watch
    ? [
        {
          name: 'Ночь в старом аббатстве',
          script: 'Тучи сгущаются',
          capacity: '10 / 15',
          mode: 'Рассказчик',
          status: 'Игра идёт',
          tone: 'live',
        },
        {
          name: 'Полуночный совет',
          script: 'Секты и Вихри',
          capacity: '12 / 15',
          mode: 'Автоматически',
          status: 'Пауза',
          tone: 'paused',
        },
      ]
    : [
        {
          name: 'Вечер во Вранском Лесу',
          script: 'Тучи сгущаются',
          capacity: '8 / 12',
          mode: 'Рассказчик',
          status: 'Набор игроков',
          tone: 'open',
        },
        {
          name: 'Тайны старой башни',
          script: 'Секты и Вихри',
          capacity: '10 / 15',
          mode: 'Автоматически',
          status: 'Набор игроков',
          tone: 'open',
          private: true,
        },
        {
          name: 'Совет горожан',
          script: 'Тучи сгущаются',
          capacity: '12 / 12',
          mode: 'Рассказчик',
          status: 'Набор игроков',
          tone: 'open',
          full: true,
        },
      ];
  let forcedState = state;
  const render = () => {
    byId('rooms').replaceChildren();
    const query = byId('search').value.trim().toLocaleLowerCase('ru');
    const filtered = ['loading', 'empty', 'error'].includes(forcedState)
      ? []
      : rooms.filter((room) => room.name.toLocaleLowerCase('ru').includes(query));
    for (const room of filtered) {
      const item = document.createElement('li');
      item.className = 'room-row';
      const identity = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'room-name';
      title.textContent =
        params.get('long') === '1'
          ? `${room.name} · ОченьДлинноеНазваниеКомнатыБезПробелов`
          : room.name;
      if (room.private) {
        const lock = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        lock.setAttribute('aria-label', 'Приватная комната');
        lock.setAttribute('role', 'img');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', '#lock');
        lock.append(use);
        title.append(lock);
      }
      const scenario = document.createElement('p');
      scenario.className = 'room-scenario';
      scenario.textContent = room.script;
      identity.append(title, scenario);
      const capacity = document.createElement('p');
      capacity.className = 'numeric';
      const label = document.createElement('small');
      label.textContent = 'Игроки';
      capacity.append(label, room.capacity);
      const status = document.createElement('span');
      status.className = `status-badge status-${room.tone}`;
      status.textContent = room.status;
      const mode = document.createElement('p');
      const modeLabel = document.createElement('small');
      modeLabel.textContent = 'Ведение';
      mode.append(modeLabel, room.mode);
      const action = document.createElement(room.full || room.private ? 'button' : 'a');
      action.textContent = watch ? 'Смотреть' : 'Присоединиться';
      action.setAttribute('aria-label', `${action.textContent} · ${room.name}`);
      if (room.full) action.disabled = true;
      else if (room.private)
        action.addEventListener('click', () => {
          byId('detail-title').textContent = 'Приватная комната';
          byId('detail-copy').textContent =
            'Для входа нужна ссылка-приглашение от создателя комнаты.';
          byId('detail-dialog').showModal();
        });
      else {
        action.className = 'action-link';
        action.href = watch ? '?screen=spectator' : '../05-waiting-player.png';
      }
      item.append(identity, capacity, status, mode, action);
      byId('rooms').append(item);
    }
    byId('catalog-state').hidden = filtered.length > 0;
    const copy =
      forcedState === 'loading'
        ? ['Загружаем комнаты…', 'Список появится после обновления.']
        : forcedState === 'error'
          ? ['Не удалось загрузить комнаты', 'Проверьте соединение и обновите список.']
          : query
            ? [
                'Комнат не найдено',
                `По запросу «${byId('search').value}» ничего нет. Сбросьте поиск или создайте лобби.`,
              ]
            : [
                'Пока нет доступных комнат',
                watch
                  ? 'Здесь появятся начавшиеся партии. Можно вернуться во вкладку «Играть».'
                  : 'Создайте лобби и пригласите игроков.',
              ];
    byId('state-title').textContent = copy[0];
    byId('state-copy').textContent = copy[1];
    byId('retry').textContent = query ? 'Сбросить поиск' : 'Обновить список';
    byId('retry').hidden = forcedState === 'loading';
    const plural = new Intl.PluralRules('ru').select(filtered.length);
    byId('result-count').textContent =
      forcedState === 'loading'
        ? 'Загрузка…'
        : `${filtered.length} ${plural === 'one' ? 'комната' : plural === 'few' ? 'комнаты' : 'комнат'}`;
  };
  byId('search').addEventListener('input', render);
  byId('retry').addEventListener('click', () => {
    forcedState = 'normal';
    byId('search').value = '';
    render();
  });
  render();
};

const renderRoom = async () => {
  byId('room').hidden = false;
  const titles = {
    player: 'Экран игрока',
    spectator: 'Наблюдение',
    grimoire: 'Гримуар Рассказчика',
  };
  document.title = `${titles[screen]} · Кровь на часовой башне`;
  byId('perspective').textContent =
    `Тучи сгущаются · ${screen === 'player' ? 'Вы — игрок' : screen === 'spectator' ? 'Вы — зритель' : 'Вы — отдельный Рассказчик'}`;
  byId('player-actions').hidden = screen !== 'player';
  byId('viewer-note').hidden = screen !== 'spectator';
  byId('chat-form').hidden = !['player', 'spectator'].includes(screen);
  if (screen === 'spectator') {
    const heading = document.createElement('h3');
    heading.textContent = 'Чат зрителей';
    const messages = document.createElement('div');
    messages.id = 'spectator-messages';
    messages.setAttribute('role', 'log');
    messages.setAttribute('aria-label', 'Сообщения зрителей');
    byId('chat-form').before(heading, messages);
    document.querySelector('label[for="message"]').textContent = 'Сообщение в чат зрителей';
  }
  byId('chat-help').textContent =
    screen === 'spectator'
      ? 'Чат игроков доступен только для чтения. Общайтесь в чате зрителей ниже. Личного чата нет.'
      : 'Публичная переписка партии.';
  byId('table-caption').textContent =
    `Живы ${players.filter((player) => !player.dead).length} из ${count}`;
  const night = state === 'night' || screen === 'grimoire';
  byId('phase').textContent =
    state === 'paused'
      ? 'Техническая пауза'
      : night
        ? 'Ночь 2'
        : state === 'voting'
          ? 'День 2 · Голосование'
          : 'День 2 · Номинации';
  byId('center-title').textContent = night
    ? 'Город засыпает'
    : state === 'voting'
      ? 'Голосование · №1'
      : 'Номинанты · 3';
  byId('public-summary').textContent = night
    ? 'Ожидаем рассвет'
    : state === 'voting'
      ? `Голосов: 3 · Нужно для казни: ${Math.ceil(players.filter((player) => !player.dead).length / 2)}`
      : 'На плахе никого нет';
  byId('public-center').querySelector('.eyebrow').textContent = night ? 'Ночь 2' : 'День 2';
  byId('public-center').querySelector('.nominees').hidden = night;
  const blocked = ['error', 'loading', 'paused', 'empty', 'night'].includes(state);
  byId('nominate').disabled = blocked;
  byId('message').disabled = blocked;
  byId('chat-form').querySelector('button').disabled = blocked;
  byId('action-help').textContent = blocked
    ? 'Игровые действия сейчас недоступны. Заметки и роль можно открыть.'
    : 'Вы живы · Посмертный голос сохранён';
  if (['error', 'loading', 'empty', 'paused'].includes(state)) {
    byId('connection-notice').hidden = false;
    byId('connection-notice').textContent = {
      error: 'Связь потеряна. Действия недоступны. Проверьте подключение и обновите страницу.',
      loading: 'Обновляем состояние партии…',
      empty: 'Сведения о партии пока недоступны. Вернитесь в каталог или обновите страницу.',
      paused: 'Партия приостановлена. Ожидаем продолжение с текущего этапа.',
    }[state];
    if (['empty', 'loading'].includes(state)) {
      byId('players').hidden = true;
      byId('public-center').hidden = true;
      byId('chat-body').replaceChildren();
      byId('table-caption').textContent = 'Состав пока недоступен';
    }
  }
  if (count > 10) document.body.classList.add('dense-table');
  for (const [index, player] of players.entries()) {
    const item = document.createElement('li');
    item.className = `player${player.dead ? ' dead' : ''}`;
    const angle = -Math.PI / 2 + (index / count) * Math.PI * 2;
    item.style.setProperty('--seat-x', Math.cos(angle));
    item.style.setProperty('--seat-y', Math.sin(angle));
    item.style.setProperty(
      '--portrait-x',
      `${[570, 766, 368, 901, 776, 368, 373, 242, 239, 368][index % 10] * 0.64}px`,
    );
    item.style.setProperty(
      '--portrait-y',
      `${[277, 322, 326, 612, 737, 326, 740, 612, 451, 326][index % 10] * 0.64}px`,
    );
    const button = document.createElement('button');
    button.setAttribute(
      'aria-label',
      `Место №${index + 1} · ${player.name} · ${player.dead ? 'Мёртв' : 'Жив'}`,
    );
    for (const [className, text] of [
      ['portrait', ''],
      ['seat', index + 1],
      ['player-name', player.name],
      ['life-state', player.dead ? 'Мёртв · голос есть' : 'Жив'],
    ]) {
      const span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      if (className === 'portrait') span.setAttribute('aria-hidden', 'true');
      button.append(span);
    }
    button.addEventListener('click', () => {
      byId('detail-title').textContent = `№${index + 1} · ${player.name}`;
      byId('detail-copy').textContent = player.dead
        ? 'Мёртв · Посмертный голос сохранён.'
        : 'Жив · Участвует в обсуждении и голосовании.';
      byId('detail-dialog').showModal();
    });
    item.append(button);
    byId('players').append(item);
    if (![0, 3, 4].includes(index)) {
      const option = document.createElement('option');
      option.value = String(index + 1);
      option.textContent = `№${index + 1} · ${player.name}`;
      byId('nominee').append(option);
    }
  }
  if (screen === 'grimoire') {
    byId('room').querySelector('.town').hidden = true;
    byId('room').querySelector('.table-meta').hidden = true;
    byId('room').querySelector('.mobile-hint').hidden = true;
    byId('room').querySelector('.table-area').setAttribute('aria-labelledby', 'grimoire-title');
    byId('chat-content').hidden = true;
    byId('panel-title').textContent = 'Порядок ночи';
    byId('storyteller-tools').hidden = false;
    const nightActor = count >= 10 ? 5 : 1;
    byId('storyteller-tools').querySelector('h3').textContent = count >= 10 ? 'Монах' : 'Гадалка';
    byId('storyteller-tools').querySelector('.night-step > p:not([class])').textContent =
      `№${nightActor + 1} · ${players[nightActor].name} выбирает цель.`;
    byId('grimoire').hidden = ['empty', 'loading'].includes(state);
    byId('pause').disabled = ['error', 'loading', 'empty'].includes(state);
    const { renderGrimoire } = await import('./grimoire.mjs');
    renderGrimoire(byId('secret-content'), players);
  }
  if (screen === 'player' && state === 'voting') {
    byId('nominate').textContent = 'Поднять руку';
    byId('nominate').setAttribute('aria-pressed', 'false');
  }
};

byId('close-detail').addEventListener('click', () => byId('detail-dialog').close());
byId('notes').addEventListener('click', () => byId('notes-dialog').showModal());
byId('close-notes').addEventListener('click', () => byId('notes-dialog').close());
byId('nominate').addEventListener('click', () => {
  if (state === 'voting') {
    const raised = byId('nominate').getAttribute('aria-pressed') !== 'true';
    byId('nominate').setAttribute('aria-pressed', String(raised));
    byId('nominate').textContent = raised ? 'Опустить руку' : 'Поднять руку';
    announce(raised ? 'Ваша рука поднята.' : 'Ваша рука опущена.');
  } else byId('nomination-dialog').showModal();
});
byId('cancel-nomination').addEventListener('click', () => byId('nomination-dialog').close());
byId('nomination-form').addEventListener('submit', (event) => {
  event.preventDefault();
  announce(`Номинация подтверждена: ${byId('nominee').selectedOptions[0].textContent}.`);
  byId('nomination-dialog').close();
  byId('nominate').disabled = true;
  byId('action-help').textContent = 'Ваша номинация за этот день использована.';
  byId('notes').focus();
});
byId('chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = byId('message').value.trim();
  if (!text) return;
  const message = document.createElement('p');
  const author = document.createElement('strong');
  author.textContent = 'Алексей · вы';
  message.append(author, text);
  byId(screen === 'spectator' ? 'spectator-messages' : 'chat-body').append(message);
  byId('message').value = '';
  announce(
    screen === 'spectator'
      ? 'Сообщение добавлено в чат зрителей.'
      : 'Сообщение добавлено в общий чат.',
  );
});
byId('conceal').addEventListener('click', () => {
  const hidden = !byId('secret-content').hidden;
  byId('secret-content').hidden = hidden;
  byId('concealed').hidden = !hidden;
  byId('conceal').textContent = hidden ? 'Показать роли' : 'Скрыть роли';
  byId('conceal').setAttribute('aria-expanded', String(!hidden));
});
byId('pause').addEventListener('click', () => {
  const paused = byId('pause').getAttribute('aria-pressed') !== 'true';
  byId('pause').setAttribute('aria-pressed', String(paused));
  byId('pause').textContent = paused ? 'Продолжить партию' : 'Техническая пауза';
  byId('phase').textContent = paused ? 'Техническая пауза' : 'Ночь 2';
  announce(
    paused ? 'Партия приостановлена на текущем шаге.' : 'Партия продолжена с текущего шага.',
  );
});

if (screen === 'catalog') renderCatalog();
else await renderRoom();
