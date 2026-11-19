import { mountAura } from './aura.mjs';

const params = new URLSearchParams(location.search);
const byId = (id) => document.getElementById(id);
const players = [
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
const portraitCenters = [
  [570, 277],
  [766, 322],
  [766, 322],
  [901, 612],
  [776, 737],
  [368, 326],
  [373, 740],
  [242, 612],
  [239, 451],
  [368, 326],
];
const sceneSelect = byId('scene');
const roleDialog = byId('role-dialog');
mountAura(byId('role-stage'), roleDialog);
const confirmDialog = byId('confirm-dialog');
const notesDialog = byId('notes-dialog');
let scene = params.get('scene') || 'moderator';
if (![...sceneSelect.options].some((option) => option.value === scene)) scene = 'moderator';
let count = [5, 10, 15, 20].includes(Number(params.get('count')))
  ? Number(params.get('count'))
  : 10;
let longNames = params.get('long') === '1';
let selected = null;
let picked = [];
let ownCard = null;
let ready = false;
let paused = false;
let managementOpen = false;
let dayPhase = 'nominations';
let demoSide = 'good';
let roleTrigger = null;
let networkOpen = false;
const isDay = () => ['moderator', 'ordinary', 'paused', 'night-blocked'].includes(scene);
const isUnavailable = () => ['offline', 'loading'].includes(scene) || paused;
const isModerator = () => scene !== 'ordinary';
const fullName = (index) =>
  longNames ? `${players[index]}_ОченьДлинноеИмяБезПробелов_ВранскийЛес` : players[index];
const roleContent = {
  good: {
    name: 'Смотритель воронов',
    category: 'Горожанин · Добрая сторона',
    ability:
      'Если вы умираете ночью, вы просыпаетесь и выбираете игрока: вы узнаёте его персонажа.',
    tip: 'Способность сработает в ту же ночь. Можно выбрать живого или мёртвого игрока.',
    image: 'Ворон на фоне ночного города',
  },
  evil: {
    name: 'Бес',
    category: 'Демон · Злая сторона',
    ability:
      'Каждую ночь, кроме первой, выберите игрока: он умирает. Если вы убиваете себя таким образом, живой Приспешник становится Бесом.',
    tip: 'В первую ночь вы узнаете своих Приспешников и три роли, которых нет в игре.',
    image: 'Бес на фоне багровой луны',
  },
};

const updateUrl = () => {
  const url = new URL(location.href);
  url.searchParams.set('scene', scene);
  url.searchParams.set('count', count);
  if (longNames) url.searchParams.set('long', '1');
  else url.searchParams.delete('long');
  history.replaceState(null, '', url);
};

const announce = (message) => {
  byId('notice').hidden = !message;
  byId('notice').textContent = message;
};

const renderPlayers = () => {
  byId('players').replaceChildren();
  for (let index = 0; index < count; index++) {
    const angle = -Math.PI / 2 + (index / count) * Math.PI * 2;
    const player = document.createElement('li');
    player.className = `player${!isDay() && picked.length === index && picked.length < count ? ' current' : ''}${picked.length > index ? ' picked' : ''}`;
    player.style.setProperty('--seat-x', Math.cos(angle));
    player.style.setProperty('--seat-y', Math.sin(angle));
    const [x, y] = portraitCenters[index % 10];
    player.style.setProperty('--portrait-x', `${x * 0.64}px`);
    player.style.setProperty('--portrait-y', `${y * 0.64}px`);
    const portrait = document.createElement('span');
    portrait.className = 'portrait';
    portrait.setAttribute('aria-hidden', 'true');
    const seat = document.createElement('span');
    seat.className = 'seat';
    seat.textContent = index + 1;
    const name = document.createElement('span');
    name.className = 'player-name';
    name.textContent = fullName(index);
    name.title = fullName(index);
    player.tabIndex = 0;
    player.setAttribute(
      'aria-label',
      `Место ${index + 1}: ${fullName(index)}${index === 0 ? ', вы' : ''}${picked.length > index ? ', карта выбрана' : ''}${picked.length === index && !isDay() ? ', выбирает карту' : ''}`,
    );
    const showName = () => {
      byId('table-caption').textContent = `№${index + 1} · ${fullName(index)}`;
    };
    player.addEventListener('click', showName);
    player.addEventListener('focus', showName);
    player.append(portrait, seat, name);
    byId('players').append(player);
  }
};

const renderCards = () => {
  byId('cards').replaceChildren();
  for (let number = 1; number <= count; number++) {
    const taken = picked.includes(number);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `card${taken ? ' taken' : ''}`;
    card.disabled = taken || picked.length > 0 || isUnavailable();
    card.setAttribute('aria-label', `Карта №${number}${taken ? ', забрана' : ', закрыта'}`);
    card.setAttribute('aria-pressed', String(selected === number));
    if (taken) card.textContent = 'Забрана';
    else {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#tower');
      icon.append(use);
      card.append(icon);
    }
    const label = document.createElement('span');
    label.className = 'card-number';
    label.textContent = number;
    card.append(label);
    const selectCard = () => {
      selected = number;
      for (const button of byId('cards').querySelectorAll('button'))
        button.setAttribute('aria-pressed', String(button === card));
      byId('selection').textContent = `Выбрана карта №${number}`;
      byId('take-card').textContent = `Взять карту №${number}`;
      byId('take-card').disabled = false;
    };
    card.addEventListener('click', selectCard);
    byId('cards').append(card);
  }
};

const phaseInfo = () => {
  if (scene === 'night-blocked')
    return {
      current: 'Первая ночь',
      title: 'Завершить ночной шаг',
      description: 'Шаг завершится, когда все подтвердят готовность.',
      help: `Готовы ${count - 2} из ${count}. Ожидаем ещё 2 игроков.`,
      blocked: true,
    };
  if (!isDay())
    return {
      current: 'Раздача ролей',
      title: 'Ожидаем раздачу',
      description: 'После выдачи всех карт первый день начнётся автоматически.',
      help:
        picked.length === count
          ? `Получение роли подтвердили ${ready ? count : count - 1} из ${count}.`
          : `Карты выбрали ${picked.length} из ${count}.`,
      blocked: picked.length < count || !ready,
    };
  if (dayPhase === 'voting')
    return {
      current: 'День 2 · Голосование',
      title: 'Следующий кандидат',
      description: 'Завершит окно голосования за №1. Далее: №4 · Лиса.',
      help: 'Принятые голоса сохраняются.',
      blocked: true,
    };
  return {
    current: 'День 2 · Номинации',
    title: 'Начать голосование',
    description: 'Закроет сбор номинаций. Первым будет №1 · Алексей.',
    help: 'Игроки голосуют по одному кандидату за раз.',
    blocked: false,
  };
};

const renderManagement = () => {
  const phase = phaseInfo();
  byId('management').hidden = !managementOpen || !isModerator();
  byId('chat').hidden = managementOpen && isModerator();
  byId('manage').hidden = !isModerator();
  byId('moderator-badge').hidden = !isModerator();
  byId('manage').setAttribute('aria-expanded', String(managementOpen));
  byId('management-phase').textContent = phase.current;
  byId('management-description').textContent = !isDay()
    ? 'Игроки выбирают по одной закрытой карте.'
    : scene === 'night-blocked'
      ? 'Программа принимает приватные заявки.'
      : dayPhase === 'voting'
        ? 'Открыто окно №1 · Алексей.'
        : 'Сбор номинаций открыт. Номинантов: 3.';
  byId('next-title').textContent = phase.title;
  byId('next-description').textContent = phase.description;
  byId('advance').textContent = phase.title;
  byId('advance').disabled = phase.blocked || isUnavailable() || !isModerator();
  byId('advance-help').textContent =
    dayPhase === 'voting' ? 'Текущее окно голосования ещё открыто.' : phase.help;
  byId('pause').textContent = paused ? 'Продолжить партию' : 'Техническая пауза';
  byId('pause').disabled = ['offline', 'loading'].includes(scene);
};

const render = () => {
  document.body.dataset.count = count;
  document.body.classList.toggle('dense-table', count > 10);
  sceneSelect.value = scene;
  byId('count').value = count;
  byId('long-names').checked = longNames;
  byId('phase').textContent =
    scene === 'night-blocked'
      ? 'Первая ночь'
      : isDay()
        ? `День 2 · ${dayPhase === 'voting' ? 'Голосование' : 'Номинации'}`
        : 'Раздача ролей';
  byId('table-caption').textContent = `Игроков за столом: ${count}`;
  byId('progress').hidden = isDay();
  byId('progress').textContent = `Карты выбрали ${picked.length} из ${count}`;
  byId('deal').hidden = isDay();
  byId('day-center').hidden = !isDay() || scene === 'night-blocked';
  byId('day-title').textContent = dayPhase === 'voting' ? 'Голосование · №1' : 'Номинанты · 3';
  byId('day-help').textContent =
    dayPhase === 'voting' ? 'Открыто голосование за №1 · Алексей' : 'Голосование ещё не началось';
  byId('turn-caption').textContent =
    picked.length === count
      ? 'Все карты выбраны'
      : `Место №${picked.length + 1} · ${fullName(picked.length)}`;
  byId('deal-title').textContent =
    picked.length === count ? 'Роли получены' : picked.length ? 'Ожидаем выбор' : 'Ваш ход';
  byId('deal-help').textContent =
    picked.length === count
      ? 'Подтвердите получение своей роли'
      : picked.length
        ? 'Следующий игрок выбирает закрытую карту'
        : 'Выберите одну из закрытых карт';
  byId('selection').textContent =
    scene === 'loading'
      ? `Сохраняем выбор карты №${selected}…`
      : selected
        ? `Выбрана карта №${selected}`
        : ownCard
          ? `Ваша карта №${ownCard} · роль скрыта`
          : 'Карта пока не выбрана';
  byId('take-card').disabled = !selected || picked.length > 0 || isUnavailable();
  byId('take-card').hidden = picked.length > 0;
  byId('take-card').textContent =
    scene === 'loading' ? 'Подтверждаем…' : selected ? `Взять карту №${selected}` : 'Взять карту';
  byId('turn-next').textContent =
    picked.length === count
      ? ready
        ? 'Все готовы. Модератор может начать первую ночь.'
        : 'Откройте роль и нажмите «Я готов».'
      : `Далее: №${Math.min(count, picked.length + 2)} · ${fullName(Math.min(count - 1, picked.length + 1))}`;
  byId('my-role').disabled = !ownCard;
  byId('toolbar-help').textContent = ownCard
    ? ready
      ? 'Ваша роль получена'
      : 'Выбрана ваша карта. Роль можно открыть снова.'
    : 'Роль откроется после выбора карты';
  byId('reconnect').disabled = scene !== 'offline';
  byId('demo-next').disabled = !ownCard || picked.length === count || isUnavailable() || isDay();
  renderPlayers();
  renderCards();
  renderManagement();
  updateUrl();
};

const showRole = (animate = false) => {
  roleTrigger = document.activeElement;
  const role = roleContent[demoSide];
  byId('role-stage').dataset.side = demoSide;
  byId('role-stage').classList.toggle('entering', animate);
  byId('role-title').textContent = role.name;
  byId('role-category').textContent = role.category;
  byId('role-ability').textContent = role.ability;
  byId('role-tip').textContent = role.tip;
  byId('medallion').setAttribute('aria-label', role.image);
  roleDialog.showModal();
  byId('hide-role').focus();
};

const closeRole = () => {
  roleDialog.close();
  if (ownCard && !isDay()) beginOtherTurns();
  if (roleTrigger?.isConnected && !roleTrigger.disabled && !roleTrigger.hidden) roleTrigger.focus();
  else byId('my-role').focus();
};

const setScene = (value) => {
  clearInterval(drawTimer);
  drawDialog.close();
  scene = value;
  selected = null;
  picked = [];
  ownCard = null;
  ready = false;
  paused = value === 'paused';
  managementOpen = ['moderator', 'paused', 'night-blocked'].includes(value);
  dayPhase = 'nominations';
  announce('');
  if (isDay()) {
    ownCard = Math.min(7, count);
    ready = true;
  }
  if (['waiting', 'ready', 'reveal-good', 'reveal-evil'].includes(value)) {
    ownCard = Math.min(7, count);
    picked = [ownCard];
  }
  if (value === 'waiting') picked = [ownCard, 2, 3];
  if (value === 'ready') picked = Array.from({ length: count }, (_, index) => index + 1);
  if (value === 'loading') selected = Math.min(7, count);
  if (value === 'offline')
    announce(
      'Связь потеряна. Выбор временно недоступен. После восстановления загрузим состояние стола.',
    );
  if (value === 'error')
    announce(
      'Выбор не принят: очередь изменилась. Стол обновлён, выберите доступную карту ещё раз.',
    );
  if (paused)
    announce('Техническая пауза. Выбор карт и переход к следующему этапу приостановлены.');
  render();
  if (value === 'deal' || value === 'error') beginDraw();
  if (value === 'waiting') beginOtherTurns();
  if (value === 'ready') startDay();
  if (value.startsWith('reveal-')) {
    demoSide = value === 'reveal-evil' ? 'evil' : 'good';
    byId('demo-role').value = demoSide;
    showRole(true);
  }
};

const handleScene = () => setScene(sceneSelect.value);
const handleCount = () => {
  count = Number(byId('count').value);
  setScene(scene);
};
const handleLongNames = () => {
  longNames = byId('long-names').checked;
  render();
};
const handleLargeText = () =>
  document.documentElement.classList.toggle('large-text', byId('large-text').checked);
const handleReducedMotion = () => {
  document.body.classList.toggle('reduce-motion', byId('reduce-motion').checked);
  byId('role-stage').classList.remove('entering');
};
const handleDemoRole = () => {
  demoSide = byId('demo-role').value;
};
const handleManage = () => {
  managementOpen = !managementOpen;
  renderManagement();
  if (managementOpen) byId('management-title').focus();
};
const handleCloseManagement = () => {
  managementOpen = false;
  renderManagement();
  byId('manage').focus();
};
const handleNetwork = () => {
  networkOpen = !networkOpen;
  byId('connection').hidden = !networkOpen;
  byId('network').setAttribute('aria-expanded', String(networkOpen));
};
const handleTakeCard = () => {
  if (!selected || isUnavailable() || picked.length) return;
  ownCard = selected;
  picked = [selected];
  selected = null;
  ready = true;
  clearInterval(drawTimer);
  drawDialog.close();
  render();
  showRole(true);
  beginOtherTurns();
};
const handleMyRole = () => showRole(false);
const handleRoleCancel = (event) => {
  event.preventDefault();
  closeRole();
};
const handleRoleKeydown = (event) => {
  if (event.key !== 'Tab') return;
  const controls = [...roleDialog.querySelectorAll('button:not(:disabled):not([hidden])')];
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
};
const handleAdvance = () => {
  const phase = phaseInfo();
  if (phase.blocked || isUnavailable() || !isModerator()) return;
  byId('confirm-title').textContent = `${phase.title}?`;
  byId('confirm-copy').textContent = phase.description;
  byId('confirm-phase').textContent = phase.title;
  confirmDialog.showModal();
};
const handleCancelPhase = () => {
  confirmDialog.close();
  byId('advance').focus();
};
const handleConfirmPhase = () => {
  confirmDialog.close();
  if (!isDay()) {
    scene = 'night-blocked';
    managementOpen = true;
  } else dayPhase = 'voting';
  render();
  announce(
    scene === 'night-blocked'
      ? 'Началась первая ночь. Ожидаем приватные заявки и готовность игроков.'
      : 'Сбор номинаций закрыт. Открыто голосование за №1 · Алексей.',
  );
  byId('management-title').focus();
};
const handlePause = () => {
  paused = !paused;
  render();
  announce(
    paused
      ? 'Техническая пауза. Игровые действия приостановлены.'
      : 'Партия продолжена с прежнего этапа.',
  );
};
const handleNext = () => {
  if (!ownCard || picked.length === count || isUnavailable()) return;
  const next = Array.from({ length: count }, (_, index) => index + 1).find(
    (number) => !picked.includes(number),
  );
  picked.push(next);
  if (picked.length === count) return startDay();
  render();
  announce(
    picked.length === count
      ? 'Все выбрали карты. После подтверждения ролей можно начать первую ночь.'
      : `Карту выбрал №${picked.length} · ${fullName(picked.length - 1)}. Следующий: №${picked.length + 1}.`,
  );
};
const handleReconnect = () => {
  scene = 'deal';
  render();
  announce('Соединение восстановлено. Состояние стола обновлено. Сейчас ваш ход.');
};
const handleNotes = () => notesDialog.showModal();
const handleCloseNotes = () => {
  notesDialog.close();
  byId('notes').focus();
};
const handleChat = (event) => {
  for (const button of document.querySelectorAll('[data-chat]'))
    button.classList.toggle('active', button === event.currentTarget);
  byId('chat-body').textContent =
    event.currentTarget.dataset.chat === 'Личные'
      ? 'Личных сообщений пока нет. Модератор не видит чужую переписку.'
      : 'Мария: Всем привет! Филин: Хорошей игры.';
};

sceneSelect.addEventListener('change', handleScene);
byId('count').addEventListener('change', handleCount);
byId('long-names').addEventListener('change', handleLongNames);
byId('large-text').addEventListener('change', handleLargeText);
byId('reduce-motion').addEventListener('change', handleReducedMotion);
byId('demo-role').addEventListener('change', handleDemoRole);
byId('manage').addEventListener('click', handleManage);
byId('close-management').addEventListener('click', handleCloseManagement);
byId('network').addEventListener('click', handleNetwork);
byId('take-card').addEventListener('click', handleTakeCard);
byId('my-role').addEventListener('click', handleMyRole);
byId('hide-role').addEventListener('click', closeRole);
roleDialog.addEventListener('cancel', handleRoleCancel);
roleDialog.addEventListener('keydown', handleRoleKeydown);
byId('advance').addEventListener('click', handleAdvance);
byId('cancel-phase').addEventListener('click', handleCancelPhase);
byId('confirm-phase').addEventListener('click', handleConfirmPhase);
byId('pause').addEventListener('click', handlePause);
byId('demo-next').addEventListener('click', handleNext);
byId('reconnect').addEventListener('click', handleReconnect);
byId('notes').addEventListener('click', handleNotes);
byId('close-notes').addEventListener('click', handleCloseNotes);
for (const button of document.querySelectorAll('[data-chat]'))
  button.addEventListener('click', handleChat);
const drawDialog = document.createElement('dialog');
drawDialog.className = 'draw-dialog';
drawDialog.setAttribute('aria-labelledby', 'deal-title');
document.body.append(drawDialog);
drawDialog.append(byId('deal'));
let drawTimer;
const startDay = () => {
  clearInterval(drawTimer);
  scene = 'moderator';
  managementOpen = false;
  dayPhase = 'day';
  ready = true;
  render();
  byId('phase').textContent = 'День 1 · Обсуждение';
  byId('day-center').hidden = true;
  announce('Все получили карты. Начался первый день.');
};
const beginOtherTurns = () => {
  clearInterval(drawTimer);
  if (picked.length >= count) return startDay();
  let deadline = Date.now() + 10000;
  drawTimer = setInterval(() => {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    announce(
      `Карту выбирает №${picked.length + 1} · ${fullName(picked.length)}. Осталось ${left} с.`,
    );
    if (left) return;
    const available = Array.from({ length: count }, (_, i) => i + 1).filter(
      (n) => !picked.includes(n),
    );
    picked.push(available[Math.floor(Math.random() * available.length)]);
    render();
    deadline = Date.now() + 10000;
    if (picked.length === count) startDay();
  }, 200);
};
const beginDraw = () => {
  byId('deal').hidden = false;
  drawDialog.showModal();
  const deadline = Date.now() + 10000;
  drawTimer = setInterval(() => {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    byId('deal-help').textContent = `Выберите карту · ${left} с. Затем — случайная выдача`;
    if (left) return;
    const available = Array.from({ length: count }, (_, i) => i + 1).filter(
      (n) => !picked.includes(n),
    );
    selected = available[Math.floor(Math.random() * available.length)];
    handleTakeCard();
    beginOtherTurns();
  }, 100);
};
drawDialog.addEventListener('cancel', (event) => event.preventDefault());
setScene(scene);
