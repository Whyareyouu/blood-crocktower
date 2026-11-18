"use client";

import Link from "next/link";
import { useState } from "react";
import { allRoles } from "../../lib/roles";

const editions: Record<string, string> = { tb: "Тучи сгущаются", bmr: "Восход кровавой луны", snv: "Секты и Вистерии", fabled: "Сказочники" };
const teams: Record<string, string> = { townsfolk: "Горожане", outsider: "Чужаки", minion: "Приспешники", demon: "Демоны", traveller: "Странники", fabled: "Сказочники" };
const mechanics = [
  ["Подготовка", "В партии 5–15 обычных игроков. Странники увеличивают общий состав до 20 и не меняют таблицу распределения ролей. Рассказчик не занимает место. Поправки состава зависят от выбранных персонажей и Сказочников.", "Setup"],
  ["Маленький город", "При 5–6 обычных игроках Приспешники и Демон не знакомятся и Демон не получает три роли для блефа. Сказочник Игрушечник изменяет эти условия по своему тексту.", "Teensyville"],
  ["Опьянение и отравление", "Игрок сохраняет свою роль, но способность не действует. Он может получать ложную информацию. Игрок обычно не узнаёт о таком состоянии; после восстановления способность снова работает, если её условия позволяют.", "States"],
  ["Регистрация", "Некоторые персонажи могут определяться другой ролью или стороной для конкретной чужой способности. Это не изменяет их настоящую роль, сторону или условие победы.", "Abilities"],
  ["Смена роли и стороны", "Смена роли и смена стороны — разные события. Превращение не означает автоматическую смену стороны, если способность не говорит об этом. Новая роль может дать новые действия и изменить условия победы.", "Abilities"],
  ["Смерть и воскрешение", "Мёртвый обычно теряет способность и право номинировать, но сохраняет один посмертный голос. Ночные смерти объявляются на рассвете. Воскрешение возвращает жизнь и обычное участие в голосованиях.", "Rules_Explanation"],
  ["Помешательство", "Помешательство — требование убедительно заявлять указанную роль или утверждение. Это оценивает человек-Рассказчик по реальным высказываниям; нарушение может вызвать указанные в способности последствия.", "Madness"],
  ["Казнь и изгнание", "Казнь и смерть от казни различаются: казнённый может выжить. Странника можно изгнать отдельным большинством всех игроков, включая мёртвых. Изгнание вызывает смерть, сохраняет участие в партии и не считается казнью. Посмертные голоса при голосовании об изгнании не тратятся.", "Travellers"],
  ["Странники", "Роль Странника объявляется публично, сторона остаётся секретной. Злой Странник узнаёт Демона. Странники не учитываются в обычном условии победы по числу живых игроков.", "Travellers"],
  ["Победа и цепочки последствий", "Добро обычно побеждает при отсутствии живого Демона, зло — при двух оставшихся обычных живых игроках. Специальные способности могут заменить или задержать этот исход. Немедленные последствия разрешаются до следующего действия.", "Rules_Explanation"],
];

export default function RulesReference() {
  const [search, setSearch] = useState("");
  const [edition, setEdition] = useState("");
  const [team, setTeam] = useState("");
  const needle = search.trim().toLocaleLowerCase("ru");
  const roles = allRoles.filter((role) => (!edition || role.edition === edition) && (!team || role.team === team) && `${role.nameRu} ${role.nameEn} ${role.abilityRu}`.toLocaleLowerCase("ru").includes(needle));
  return <main><p><Link href="/">← К игре</Link></p><h1>Справочник базовой коробки</h1><p>99 персонажей: три сценария, 15 Странников и 12 Сказочников. Русские названия — рабочие переводы проекта; у каждой карточки есть ссылка на первоисточник.</p>
    <section aria-labelledby="mechanics-title"><h2 id="mechanics-title">Общие механики</h2>{mechanics.map(([title, text, source]) => <details key={title}><summary>{title}</summary><p>{text}</p><p><a href={`https://wiki.bloodontheclocktower.com/${source}`} target="_blank" rel="noreferrer">Официальные правила</a></p></details>)}</section>
    <section aria-labelledby="roles-title"><h2 id="roles-title">Персонажи</h2><div className="filters"><label>Поиск по имени и способности<input value={search} onChange={(event) => setSearch(event.target.value)} /></label><label>Сценарий<select value={edition} onChange={(event) => setEdition(event.target.value)}><option value="">Все сценарии</option>{Object.entries(editions).map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label><label>Тип персонажа<select value={team} onChange={(event) => setTeam(event.target.value)}><option value="">Все типы</option>{Object.entries(teams).map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label></div><p role="status">Найдено: {roles.length} из {allRoles.length}</p>
      {roles.map((role) => <details key={role.id}><summary>{role.nameRu} · {role.nameEn} · {teams[role.team]}</summary><p>{role.abilityRu}</p><p>{editions[role.edition]}{role.setup && " · изменяет подготовку"}</p>{role.exceptionsRu.length > 0 && <ul>{role.exceptionsRu.map((exception) => <li key={exception}>{exception}</li>)}</ul>}<p>Первая ночь: {role.night.firstNight ?? "нет действия"}; следующие ночи: {role.night.otherNight ?? "нет действия"}.</p>{role.reminders.length > 0 && <p>Метки: {role.reminders.map((reminder) => reminder.labelRu).join(", ")}.</p>}<p><a href={role.source.url} target="_blank" rel="noreferrer">Первоисточник: {role.nameEn}</a></p></details>)}
    </section>
  </main>;
}
