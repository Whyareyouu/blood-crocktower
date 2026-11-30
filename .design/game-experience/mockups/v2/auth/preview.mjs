const dialog = document.querySelector('dialog');
const form = document.querySelector('form');
const notice = document.querySelector('.notice');
const heading = document.querySelector('h1');
const password = document.querySelector('#password');
const repeat = document.querySelector('#repeat');
const submit = document.querySelector('.primary');

const setScreen = (screen) => {
  const registering = screen === 'register';
  document.body.dataset.screen = registering ? 'register' : 'login';
  heading.textContent = registering ? 'Зарегистрироваться' : 'Войти в аккаунт';
  submit.textContent = registering ? 'Создать аккаунт' : 'Войти';
  password.autocomplete = registering ? 'new-password' : 'current-password';
  password.placeholder = registering ? 'Придумайте пароль' : 'Введите пароль от аккаунта';
  repeat.disabled = !registering;
  form.reset();
  notice.textContent = '';
  for (const button of document.querySelectorAll('[data-password]')) {
    document.getElementById(button.dataset.password).type = 'password';
    button.setAttribute('aria-pressed', 'false');
  }
  document.title = `${registering ? 'Регистрация' : 'Вход'} · Кровь на часовой башне`;
  const url = new URL(window.location.href);
  url.searchParams.set('screen', registering ? 'register' : 'login');
  history.replaceState(null, '', url);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
};

const handleOpen = (event) => {
  setScreen(event.currentTarget.dataset.open);
};

const handleClose = () => {
  dialog.close();
  document.querySelector(`[data-open="${document.body.dataset.screen}"]`).focus();
};

const handleToggle = (event) => {
  const button = event.currentTarget;
  const input = document.getElementById(button.dataset.password);
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(visible));
};

const handleSubmit = (event) => {
  event.preventDefault();
  notice.textContent = 'Это макет: данные не отправляются, аккаунт не создаётся.';
};

const handleInfo = (event) => {
  notice.textContent = event.currentTarget.dataset.info;
};

const handleLegal = () => {
  notice.textContent = 'Документы показаны как элементы макета. Тексты соглашений не подключены.';
};

for (const button of document.querySelectorAll('[data-open]')) {
  button.addEventListener('click', handleOpen);
}

for (const button of document.querySelectorAll('[data-password]')) {
  button.addEventListener('click', handleToggle);
}

for (const button of document.querySelectorAll('[data-info]')) {
  button.addEventListener('click', handleInfo);
}

for (const button of document.querySelectorAll('.legal')) {
  button.addEventListener('click', handleLegal);
}

document.querySelector('.close').addEventListener('click', handleClose);
form.addEventListener('submit', handleSubmit);
setScreen(new URLSearchParams(location.search).get('screen'));
