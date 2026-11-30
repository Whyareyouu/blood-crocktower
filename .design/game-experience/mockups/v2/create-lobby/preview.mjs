const dialog = document.querySelector('dialog');
const form = document.querySelector('form');
const title = document.querySelector('h1');
const notice = document.querySelector('.notice');
const back = document.querySelector('.back');
const name = document.querySelector('#room-name');
const password = document.querySelector('#room-password');
const capacity = document.querySelector('#capacity');
const params = new URLSearchParams(location.search);
const scriptNames = {
  trouble_brewing: 'Тучи сгущаются',
  sects_and_violets: 'Секты и Вистерии',
  bad_moon_rising: 'Восход кровавой луны',
};
let step = Math.min(3, Math.max(1, Number(params.get('step')) || 1));

const updateSummary = () => {
  document.querySelector('#summary-script').textContent = scriptNames[form.elements.script.value];
  document.querySelector('#summary-mode').textContent =
    form.elements.mode.value === 'human' ? 'Человек-Рассказчик' : 'Автоматическое ведение';
  document.querySelector('#summary-capacity').textContent = `До ${capacity.value} игроков`;
};

const renderStep = () => {
  for (const panel of document.querySelectorAll('[data-panel]'))
    panel.hidden = Number(panel.dataset.panel) !== step;
  for (const item of document.querySelectorAll('[data-step]')) {
    const number = Number(item.dataset.step);
    if (number === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
    item.classList.toggle('complete', number < step);
    item.querySelector('.step-number').textContent = number < step ? '✓' : number;
  }
  back.hidden = step === 1;
  document.querySelector('#next-label').textContent = step === 3 ? 'Создать лобби' : 'Продолжить';
  notice.textContent = '';
  document.title = `Создать лобби · Шаг ${step} из 3`;
  updateSummary();
  title.focus();
  dialog.scrollTop = 0;
};

const updateMode = () => {
  document.querySelector('#mode-note').textContent =
    form.elements.mode.value === 'human'
      ? 'Вам доступен Гримуар. Рассказчик не занимает игровое место.'
      : 'Вы получаете случайного персонажа и не видите Гримуар. Спорные ситуации ставят партию на паузу.';
  updateSummary();
};

const updateVisibility = () => {
  const privateRoom = form.elements.visibility.value === 'private';
  document.querySelector('.password-field').hidden = !privateRoom;
  password.disabled = !privateRoom;
  password.required = privateRoom;
  document.querySelector('#visibility-note').textContent = privateRoom
    ? 'Видно в списке игр с замком. Для входа нужен пароль.'
    : 'Видно в списке игр. Присоединиться может любой.';
};

const updateName = () => {
  document.querySelector('#name-count').textContent = `${name.value.length} / 80`;
  name.removeAttribute('aria-invalid');
  document.querySelector('#name-error').hidden = true;
};

const updateCapacity = () => {
  if (capacity.value !== '')
    capacity.value = Math.min(15, Math.max(5, Math.round(Number(capacity.value) || 15)));
  document.querySelector('#minus').disabled = Number(capacity.value) <= 5;
  document.querySelector('#plus').disabled = Number(capacity.value) >= 15;
  updateSummary();
};

const handleCapacity = (event) => {
  capacity.value = Number(capacity.value) + (event.currentTarget.id === 'plus' ? 1 : -1);
  updateCapacity();
};

const handleSubmit = (event) => {
  event.preventDefault();
  notice.textContent = '';
  if (step < 3) {
    if (!capacity.checkValidity() && step === 2) {
      capacity.reportValidity();
      return;
    }
    step += 1;
    renderStep();
    return;
  }
  const invalidName = !name.value.trim();
  const invalidPassword = !password.disabled && !password.value.trim();
  document.querySelector('#name-error').hidden = !invalidName;
  document.querySelector('#password-error').hidden = !invalidPassword;
  name.setAttribute('aria-invalid', String(invalidName));
  password.setAttribute('aria-invalid', String(invalidPassword));
  if (invalidName || invalidPassword) {
    (invalidName ? name : password).focus();
    return;
  }
  notice.textContent =
    'Настройки готовы. Это дизайн-прототип: лобби не создаётся, данные не отправляются.';
};

const handleBack = () => {
  step -= 1;
  renderStep();
};
const handleClose = () => {
  dialog.close();
  document.querySelector('#open').focus();
};
const handleOpen = () => {
  dialog.showModal();
  renderStep();
};
const handlePassword = () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  document.querySelector('#show-password').setAttribute('aria-pressed', String(visible));
  document
    .querySelector('#show-password')
    .setAttribute('aria-label', visible ? 'Скрыть пароль' : 'Показать пароль');
};
const handlePasswordInput = () => {
  password.removeAttribute('aria-invalid');
  document.querySelector('#password-error').hidden = true;
};

form.addEventListener('submit', handleSubmit);
back.addEventListener('click', handleBack);
document.querySelector('.dismiss').addEventListener('click', handleClose);
document.querySelector('#open').addEventListener('click', handleOpen);
dialog.addEventListener('cancel', handleClose);
name.addEventListener('input', updateName);
password.addEventListener('input', handlePasswordInput);
capacity.addEventListener('change', updateCapacity);
document.querySelector('#minus').addEventListener('click', handleCapacity);
document.querySelector('#plus').addEventListener('click', handleCapacity);
document.querySelector('#show-password').addEventListener('click', handlePassword);
for (const input of form.elements.mode) input.addEventListener('change', updateMode);
for (const input of form.elements.visibility) input.addEventListener('change', updateVisibility);
if (params.get('mode') === 'auto') form.elements.mode.value = 'auto';
if (params.get('visibility') === 'private') form.elements.visibility.value = 'private';
updateMode();
updateVisibility();
updateCapacity();
handleOpen();
