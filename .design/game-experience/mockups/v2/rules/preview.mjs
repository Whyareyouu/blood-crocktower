const panels = [...document.querySelectorAll('.panel')];
const desktopLinks = [...document.querySelectorAll('.contents a')];
const mobileNavigation = document.querySelector('[data-mobile-nav]');
const mobileContents = document.querySelector('.mobile-contents');
const search = document.querySelector('#term-search');
const terms = [...document.querySelectorAll('.terms > div')];
const searchStatus = document.querySelector('.search-status');
const searchEmpty = document.querySelector('.search-empty');
const roleSearch = document.querySelector('#role-search');
const roleEdition = document.querySelector('#role-edition');
const roleCatalog = document.querySelector('[data-role-catalog]');
const catalogStatus = document.querySelector('.catalog-status');
const catalogEmpty = document.querySelector('.catalog-empty');
const catalogError = document.querySelector('.catalog-error');
const teamNames = {
  townsfolk: 'Горожанин · добро',
  outsider: 'Чужак · добро',
  minion: 'Приспешник · зло',
  demon: 'Демон · зло',
  traveller: 'Странник · сторона скрыта',
  fabled: 'Сказочник · правило партии',
};
let roles = [];

const createTextElement = (tag, text, className) => {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
};

const filterRoles = () => {
  const query = roleSearch.value.trim().toLocaleLowerCase('ru-RU');
  const edition = roleEdition.value;
  const matches = roles.filter((role) => {
    const inEdition =
      edition === 'all' ||
      (edition === 'traveller' || edition === 'fabled'
        ? role.team === edition
        : role.edition === edition && role.team !== 'traveller');
    return (
      inEdition &&
      `${role.nameRu} ${role.nameEn} ${role.abilityRu}`.toLocaleLowerCase('ru-RU').includes(query)
    );
  });
  roleCatalog.replaceChildren();
  for (const role of matches) {
    const card = document.createElement('details');
    card.className = 'role-entry';
    card.dataset.team = role.team;
    const summary = document.createElement('summary');
    const title = document.createElement('span');
    title.append(
      createTextElement('strong', role.nameRu),
      createTextElement('small', teamNames[role.team]),
    );
    const cue = createTextElement('span', '+', 'disclosure-cue');
    cue.setAttribute('aria-hidden', 'true');
    summary.append(title, cue);
    const body = document.createElement('div');
    body.append(createTextElement('p', role.abilityRu));
    if (role.exceptionsRu.length) {
      const list = document.createElement('ul');
      list.className = 'plain-list';
      for (const exception of role.exceptionsRu) list.append(createTextElement('li', exception));
      body.append(list);
    }
    const source = createTextElement('a', 'Официальное описание ↗');
    source.href = role.url;
    source.target = '_blank';
    source.rel = 'noreferrer';
    body.append(source);
    card.append(summary, body);
    roleCatalog.append(card);
  }
  catalogStatus.textContent = `Показано: ${matches.length} из ${roles.length} персонажей`;
  catalogEmpty.hidden = matches.length > 0;
};

const loadRoles = async () => {
  catalogStatus.textContent = 'Загрузка справочника…';
  catalogEmpty.hidden = true;
  catalogError.hidden = true;
  try {
    const response = await fetch('roles.json');
    if (!response.ok) throw new Error('Каталог недоступен');
    roles = await response.json();
    filterRoles();
  } catch {
    catalogStatus.textContent = '';
    catalogError.hidden = false;
  }
};

const resetRoles = () => {
  roleSearch.value = '';
  roleEdition.value = 'tb';
  filterRoles();
  roleSearch.focus();
};

for (const link of desktopLinks) {
  mobileNavigation.append(link.cloneNode(true));
}

const showSection = (moveFocus = false) => {
  const requested = location.hash.slice(1) || 'intro';
  const current = panels.find((panel) => panel.id === requested) || panels[0];
  for (const panel of panels) {
    panel.hidden = panel !== current;
  }
  for (const link of document.querySelectorAll('.contents a, [data-mobile-nav] a')) {
    if (link.hash === `#${current.id}`) {
      link.setAttribute('aria-current', 'true');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  mobileContents.open = false;
  document.title = `${current.querySelector('h2').textContent} · Правила игры`;
  if (moveFocus) {
    document.querySelector('#content').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
};

const filterTerms = () => {
  const query = search.value.trim().toLocaleLowerCase('ru-RU');
  let found = 0;
  for (const term of terms) {
    term.hidden = !term.textContent.toLocaleLowerCase('ru-RU').includes(query);
    if (!term.hidden) found += 1;
  }
  searchEmpty.hidden = found > 0;
  searchStatus.textContent = query ? `Найдено: ${found} из ${terms.length}` : '';
};

const clearSearch = () => {
  search.value = '';
  filterTerms();
  search.focus();
};

window.addEventListener('hashchange', () => showSection(true));
search.addEventListener('input', filterTerms);
document.querySelector('[data-clear-search]').addEventListener('click', clearSearch);
showSection();
roleSearch.addEventListener('input', filterRoles);
roleEdition.addEventListener('change', filterRoles);
document.querySelector('[data-reset-roles]').addEventListener('click', resetRoles);
document.querySelector('[data-retry-roles]').addEventListener('click', loadRoles);
loadRoles();
