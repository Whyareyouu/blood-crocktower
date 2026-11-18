"use client";

import Link from "next/link";
import ProgramTools from "./program-tools";
import { useState, type FormEvent } from "react";
import type { GameAssignment, GameCommand, GameGrimoire, GameInformation, GamePlayer, GamePublicEvent, GameView, RoomView, Script } from "../lib/contracts/generated";
import { alignmentName, roleDescription, roleName, playableRoles, scriptRoles, travelerRoles, fabledRoles } from "../lib/roles";

const phases: Record<string, string> = { preparation: "Подготовка", first_night: "Первая ночь", night: "Ночь", dawn: "Рассвет", day: "День", nominations: "Номинации", nomination_pending: "Решение по номинации", voting: "Голосование", execution: "Казнь", dusk: "Закат", fiddler: "Состязание Скрипача", finished: "Партия завершена" };
const nextPhase: Record<string, string> = { preparation: "Начать первую ночь", first_night: "Перейти к рассвету", night: "Перейти к рассвету", dawn: "Объявить день", day: "Открыть номинации", nominations: "Закрыть номинации", execution: "Перейти к закату", dusk: "Начать следующую ночь" };
type Change = <T>(path: string, method?: string, body?: object) => Promise<T>;
type Perform = (task: () => Promise<void>) => Promise<void>;
type Send = (command: GameCommand) => void;

function RoleOptions({ optional = false, townsfolk = false, good = false, script }: { optional?: boolean; townsfolk?: boolean; good?: boolean; script?: Script }) {
  return <>{optional && <option value="">Не выбрано</option>}{(script ? [...scriptRoles(script), ...travelerRoles] : playableRoles).filter((r) => (!townsfolk || r.team === "townsfolk") && (!good || r.team === "townsfolk" || r.team === "outsider")).map((role) => <option key={role.id} value={role.id}>{role.nameRu}</option>)}</>;
}

function PlayerOptions({ view, optional = false }: { view: GameView; optional?: boolean }) {
  return <>{optional && <option value="">Не выбрано</option>}{view.players.map((p) => <option key={p.id} value={p.id}>{p.seat + 1}. {p.name}{p.alive ? "" : " (мёртв)"}</option>)}</>;
}

function values(data: FormData, keys: string[]) { return keys.map((key) => String(data.get(key) ?? "")).filter(Boolean); }

export default function GamePanel({ room, userId, view, disabled, action, change, onView }: {
  room: RoomView; userId: string; view: GameView | null | undefined; disabled: boolean;
  action: Perform; change: Change; onView: (view: GameView | null) => void;
}) {
  const storyteller = room.room.mode === "human_storyteller" && room.storytellerId === userId;
  const canStart = storyteller || (room.room.mode === "program_storyteller" && room.room.creator.id === userId);
  const [nightRole, setNightRole] = useState("fortuneteller");
  const send: Send = (command) => void action(async () => { onView(await change<GameView>(`/rooms/${room.room.id}/game/commands`, "POST", command)); });
  if (view === undefined) return <p role="status">Загружаем состояние партии…</p>;
  if (!view) return <StartPreparation room={room} canStart={canStart} disabled={disabled} action={action} change={change} onView={onView} />;

  const name = (id?: string) => view.players.find((p) => p.id === id)?.name ?? "—";
  const playing = view.players.some((p) => p.id === userId && !p.exiled);
  const finished = !!view.winner;
  const night = view.phase === "night" || view.phase === "first_night";
  const day = ["day", "nominations", "voting", "execution"].includes(view.phase);
  const publicVoudon = view.players.some((p) => p.travelerRole === "voudon" && p.alive && !p.exiled);
  const ballot = view.ballot;
  const self = view.self;
  return <div className="game-panel" aria-labelledby="game-title">
    <div className="toolbar"><h3 id="game-title">Городская площадь</h3><p role="status">{phases[view.phase] ?? view.phase} · день {view.day}</p></div>
    {view.winner && <p className="winner" role="status">Победило {view.winner === "good" ? "добро" : "зло"}.</p>}
    {room.room.mode === "program_storyteller" && <ProgramTools room={room} view={view} disabled={disabled} send={send} />}
    <ol className="town-circle" aria-label="Игроки по часовой стрелке">{view.players.map((p) => <li key={p.id} className={p.alive ? "" : "dead"}>
      <span className="seat-number" aria-hidden="true">{p.seat + 1}</span><strong>{p.name}{p.id === userId && " · вы"}</strong><span>{p.alive ? "Жив" : "Мёртв"}{!p.alive && (p.ghostVote ? " · посмертный голос сохранён" : " · посмертный голос потрачен")}{p.travelerRole && ` · Странник: ${roleName(p.travelerRole)}`}{p.exiled && " · изгнан"}</span>
    </li>)}</ol>
    {view.fabled?.length ? <p>Сказочники в игре: {view.fabled.map(roleName).join(", ")}</p> : null}
    <p>{view.blockId ? `На плахе: ${name(view.blockId)} · ${view.blockVotes} голосов` : "На плахе никого нет"}{view.tied ? " · равенство голосов, казни пока нет" : ""}.</p>
    {view.pending && <p role="status">{name(view.pending.playerId)} {view.pending.kind === "slayer" ? "заявляет выстрел в" : "номинирует"} {name(view.pending.targetId)}. Рассказчик разрешает действие.</p>}
    {view.phase === "fiddler" && playing && !finished && <div className="ballot"><h4>Финальный выбор Скрипача</h4><p>Все игроки, включая мёртвых, выбирают одного из двух соперников. Посмертный голос не расходуется.</p>{view.fiddler?.map((id) => { const supported = view.history.findLast((event) => event.kind === "fiddler_vote" && event.playerId === userId && event.targetId === id)?.yes ?? false; return <button key={id} disabled={disabled} aria-pressed={supported} onClick={() => send({ kind: "fiddler_vote", targetId: id, yes: !supported })}>{supported ? "Снять поддержку" : "Поддержать"} {name(id)}</button>; })}</div>}
    {self && <details className="private-card"><summary>Ваш персонаж и личная информация</summary><h4>{roleName(self.role)} · {alignmentName(self.alignment)}</h4><p>{roleDescription(self.role)}</p>{self.choice && <p>Последний отправленный выбор: {roleName(self.choice.role)}; {self.choice.targets?.map(name).join(", ") || "без целей"}.</p>}
      <InformationList information={self.information ?? []} name={name} />
    </details>}
    {ballot && <div className="ballot" aria-labelledby="ballot-title"><h4 id="ballot-title">{ballot.kind === "exile" ? "Изгнание" : "Голосование за"} {name(ballot.nomineeId)}</h4><p>Номинирует {name(ballot.nominatorId)}. Порог: {ballot.threshold}. Подсчитано «за»: {ballot.votes}.</p><p role="status">{ballot.index < ballot.order.length ? `Следующий голос: ${name(ballot.order[ballot.index])}` : "Подсчёт завершён"}</p>
      <ol>{ballot.order.map((id, index) => <li key={id} aria-current={index === ballot.index ? "step" : undefined}>{name(id)}: {index < ballot.index ? ballot.counted[id] ? "за" : "против" : ballot.hands[id] ? "рука поднята" : "рука опущена"}</li>)}</ol>
      {playing && !finished && <div className="toolbar"><button disabled={disabled || userId in ballot.counted || (ballot.kind !== "exile" && !publicVoudon && !view.players.find((p) => p.id === userId)?.alive && !view.players.find((p) => p.id === userId)?.ghostVote)} aria-pressed={!!ballot.hands[userId]} onClick={() => send({ kind: "vote", yes: !ballot.hands[userId] })}>{ballot.hands[userId] ? "Опустить руку" : "Поднять руку"}</button><p className="field-help">Голос фиксируется, когда Рассказчик доходит до вашего места. Дворецкий голосует, только если его хозяин держит руку поднятой.{publicVoudon && " При действующей способности Вудуиста голосуют он и мёртвые без расхода жетонов; действительность способности проверяет сервер."}</p></div>}
      {storyteller && <button disabled={disabled} onClick={() => send({ kind: "count_vote" })}>Подсчитать следующий голос</button>}
    </div>}
    {playing && !finished && day && view.players.some((p) => p.travelerRole && p.alive && !p.exiled) && !ballot && <form onSubmit={(e) => { e.preventDefault(); send({ kind: "exile", targetId: String(new FormData(e.currentTarget).get("target")) }); }}><label>Предложить изгнание Странника<select name="target" required disabled={disabled}>{view.players.filter((p) => p.travelerRole && p.alive && !p.exiled).map((p) => <option value={p.id} key={p.id}>{p.name} · {roleName(p.travelerRole)}</option>)}</select></label><p className="field-help">За изгнание голосуют и живые, и мёртвые; посмертный голос не расходуется. Изгнание может вызвать смерть, но не считается казнью; игрок остаётся участником партии.</p><button disabled={disabled || !!view.pending}>Предложить изгнание</button></form>}
    {playing && !finished && <div className="game-actions">
      {day && <PublicAbilities view={view} disabled={disabled} send={send} />}
      {view.phase === "nominations" && <form onSubmit={(e) => { e.preventDefault(); send({ kind: "nominate", targetId: String(new FormData(e.currentTarget).get("target")) }); }}><label>Кого номинировать<select name="target" required disabled={disabled}><PlayerOptions view={view} /></select></label><button disabled={disabled}>Номинировать</button></form>}
      {(["day", "nominations", "voting", "execution"].includes(view.phase)) && <details><summary>Публичное действие Истребителя</summary><p className="field-help">Любой игрок может заявить это действие для блефа. Результат определяет сервер.</p><form onSubmit={(e) => { e.preventDefault(); send({ kind: "slayer", targetId: String(new FormData(e.currentTarget).get("target")) }); }}><label>Цель выстрела<select name="target" required disabled={disabled}><PlayerOptions view={view} /></select></label><button disabled={disabled || !!view.pending}>Заявить выстрел</button></form></details>}
      {night && room.room.mode === "human_storyteller" && <details><summary>Отправить ночной выбор Рассказчику</summary><p className="field-help">Выбор приватен. Возможность отправить его не подтверждает настоящую роль. Рассказчик разрешает действия в ночном порядке.</p><form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); send({ kind: "night_choice", role: nightRole, targets: values(data, ["first", "second", "third"]), text: String(data.get("text") ?? "") }); }}><label>Заявленная способность<select value={nightRole} onChange={(e) => setNightRole(e.target.value)} disabled={disabled}><RoleOptions /></select></label><p>{roleDescription(nightRole)}</p><label>Первая цель<select name="first" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional /></select></label><label>Вторая цель<select name="second" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional /></select></label><label>Третья цель<select name="third" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional /></select></label><label>Пояснение выбора<textarea name="text" rows={2} maxLength={2000} disabled={disabled} /></label><button disabled={disabled}>Отправить ночной выбор</button></form></details>}
      <form onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const text = String(new FormData(form).get("text")); void action(async () => { onView(await change<GameView>(`/rooms/${room.room.id}/game/commands`, "POST", { kind: "claim", text })); form.reset(); }); }}><label>Публичное заявление<textarea name="text" required maxLength={2000} rows={2} disabled={disabled} placeholder="Ваше заявление о роли или действии" /></label><button disabled={disabled}>Опубликовать заявление</button></form>
    </div>}
    {storyteller && view.grimoire && <details className="grimoire" open><summary>Закрытый Гримуар Рассказчика</summary><p className="field-help">Эти сведения получает только отдельный Рассказчик. Фактическая смерть ночью объявляется игрокам на рассвете.</p>
      {view.phase === "preparation" && <Setup key={view.grimoire.players.map((p) => `${p.id}:${p.role}`).join(",")} view={view} grimoire={view.grimoire} script={room.room.script} disabled={disabled} send={send} />}
      <GrimoirePlayers players={view.grimoire.players} />
      <PrivateReminders grimoire={view.grimoire} name={name} />
      {!finished && <StorytellerTools room={room} view={view} disabled={disabled} send={send} />}
      <details><summary>Выданная игрокам информация</summary>{Object.entries(view.grimoire.information ?? {}).map(([id, information]) => <div key={id}><h4>{name(id)}</h4><InformationList information={information} name={name} /></div>)}</details>
      {view.grimoire.bluffs?.length > 0 && <p>Блефы Демона: {view.grimoire.bluffs.map(roleName).join(", ")}. Ложная цель: {name(view.grimoire.redHerring)}.</p>}
      {night && <NightResolution key={`${view.day}:${view.grimoire.nightIndex}`} view={view} grimoire={view.grimoire} disabled={disabled} send={send} />}
      {view.pending && <RegistrationForm view={view} grimoire={view.grimoire} disabled={disabled} send={send} kind={view.pending.kind === "slayer" ? "resolve_slayer" : "resolve_nomination"} title={view.pending.kind === "slayer" ? "Разрешить публичный выстрел" : "Разрешить номинацию и способность Девственницы"} />}
      {!finished && !view.pending && nextPhase[view.phase] && <button disabled={disabled} onClick={() => send({ kind: "advance" })}>{nextPhase[view.phase]}</button>}
    </details>}
    <details className="public-history"><summary>Публичная история партии ({view.history?.length ?? 0})</summary><ol>{view.history?.map((event, i) => <li key={i}>День {event.day}: {eventText(event, name)}</li>)}</ol></details>
    <p><Link href="/rules" target="_blank" rel="noreferrer">Справочник всех 99 персонажей и общих механик</Link></p>
    <details><summary>Способности сценария</summary><dl>{scriptRoles(room.room.script).map((role) => <div key={role.id}><dt><a href={role.source.url} target="_blank" rel="noreferrer">{role.nameRu}</a></dt><dd>{role.abilityRu}</dd></div>)}</dl></details>
  </div>;
}

function Setup({ view, grimoire, script, disabled, send, submitLabel = "Сохранить состав и секреты" }: { view: GameView; grimoire: GameGrimoire; script: Script; disabled: boolean; send: Send; submitLabel?: string }) {
  const [roles, setRoles] = useState<Record<string, string>>(() => Object.fromEntries(grimoire.players.map((p) => [p.id, p.role])));
  function configure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const assignments: GameAssignment[] = view.players.map((p) => ({ playerId: p.id, role: roles[p.id], ...(travelerRoles.some((r) => r.id === roles[p.id]) ? { alignment: String(data.get(`alignment:${p.id}`)) as "good" | "evil" } : {}), ...(["drunk", "lunatic"].includes(roles[p.id]) ? { shownRole: String(data.get(`shown:${p.id}`)) } : {}) }));
    send({ kind: "configure", assignments, bluffs: values(data, ["bluff1", "bluff2", "bluff3"]), redHerring: String(data.get("redHerring")) });
  }
  return <form className="game-setup" onSubmit={configure}><h4>Состав партии</h4><p>Назначьте неповторяющиеся роли с подходящим для числа игроков составом. Сервер проверяет таблицу числа игроков и поправки выбранных персонажей. Обычных игроков — 5–15, со Странниками — до 20. Пьянице показывается отсутствующий Горожанин, Безумцу — Демон.</p>
    {view.players.map((p) => <div className="assignment" key={p.id}><label>Роль: {p.name}<select value={roles[p.id] ?? ""} required disabled={disabled} onChange={(e) => setRoles((previous) => ({ ...previous, [p.id]: e.target.value }))}><RoleOptions optional script={script} /></select></label>{travelerRoles.some((r) => r.id === roles[p.id]) && <label>Сторона Странника {p.name}<select name={`alignment:${p.id}`} defaultValue={grimoire.players.find((player) => player.id === p.id)?.alignment || "good"} disabled={disabled}><option value="good">Добрая</option><option value="evil">Злая</option></select></label>}{["drunk", "lunatic"].includes(roles[p.id]) && <label>Показанная роль {p.name}<select name={`shown:${p.id}`} defaultValue={grimoire.players.find((player) => player.id === p.id)?.shownRole || ""} required disabled={disabled}>{roles[p.id] === "lunatic" ? playableRoles.filter((r) => r.team === "demon" && scriptRoles(script).some((allowed) => allowed.id === r.id)).map((r) => <option value={r.id} key={r.id}>{r.nameRu}</option>) : <RoleOptions townsfolk script={script} />}</select></label>}</div>)}
    <div className="game-grid">{[1, 2, 3].map((n) => <label key={n}>Блеф Демона {n}<select name={`bluff${n}`} defaultValue={grimoire.bluffs?.[n - 1] ?? ""} required disabled={disabled}><RoleOptions optional good script={script} /></select></label>)}</div>
    <label>Ложная цель для Гадалки (добрый игрок)<select name="redHerring" defaultValue={grimoire.redHerring || ""} disabled={disabled}><PlayerOptions view={view} optional /></select></label><p className="field-help">Укажите цель, если в составе есть Гадалка или Пьяница с показанной ролью Гадалки.</p><button disabled={disabled}>{submitLabel}</button>
  </form>;
}

function GrimoirePlayers({ players }: { players: GamePlayer[] }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Прокручиваемая таблица Гримуара"><table className="grimoire-table"><caption>Настоящие роли и эффекты</caption><thead><tr><th scope="col">Игрок</th><th scope="col">Настоящая роль</th><th scope="col">Показанная роль</th><th scope="col">Состояние</th></tr></thead><tbody>{players.map((p) => <tr key={p.id}><th scope="row">{p.seat + 1}. {p.name}</th><td>{roleName(p.role)}<br />{alignmentName(p.alignment)}</td><td>{roleName(p.shownRole)}</td><td>{p.alive ? "Жив" : "Мёртв"} · публично {p.publicAlive ? "жив" : "мёртв"}{p.role === "drunk" && " · пьян"}{p.poisoned && " · отравлен"}{p.protected && " · защищён"}{p.masterId && ` · хозяин: ${players.find((master) => master.id === p.masterId)?.name}`}{!p.ghostVote && " · голос потрачен"}{p.virginUsed && " · способность Девственницы использована"}{p.slayerUsed && " · выстрел использован"}{p.exiled && " · изгнан"}</td></tr>)}</tbody></table></div>;
}

function RegistrationFields({ grimoire, chef = false }: { grimoire: GameGrimoire; chef?: boolean }) {
  const players = grimoire.players;
  const ability = (p: GamePlayer) => (p.role === "apprentice" ? grimoire.extra?.abilities?.[p.id] : p.role === "philosopher" ? grimoire.snv?.abilities?.[p.id] : undefined) || p.role;
  return <>{players.filter((p) => ability(p) === "spy" || ability(p) === "recluse" || grimoire.extra?.revolutionary?.includes(p.id)).map((p) => <div key={p.id}><label>Регистрация {p.name}<select name={`registration:${p.id}`} defaultValue="" disabled={p.poisoned && !grimoire.extra?.revolutionary?.includes(p.id)}><option value="">Настоящая роль и сторона</option>{grimoire.extra?.revolutionary?.includes(p.id) && <><option value="good">Добрая сторона (Революционер)</option><option value="evil">Злая сторона (Революционер)</option></>}<option value={ability(p) === "spy" ? "good" : "evil"}>Только {ability(p) === "spy" ? "добрая" : "злая"} сторона</option>{playableRoles.filter((role) => grimoire.extra?.revolutionary?.includes(p.id) ? role.team !== "traveller" : ability(p) === "spy" ? role.team === "townsfolk" || role.team === "outsider" : role.team === "minion" || role.team === "demon").map((role) => <option key={role.id} value={role.id}>{role.nameRu}</option>)}</select></label>
    {chef && !p.poisoned && <div className="game-grid">{[-1, 1].map((direction) => {
      const index = players.findIndex((player) => player.id === p.id);
      const neighbor = players[(index + direction + players.length) % players.length];
      return <label key={neighbor.id}>Сторона {p.name} для пары с {neighbor.name}<select name={`registration:${p.id}|${neighbor.id}`} defaultValue=""><option value="">Как в общей регистрации</option><option value={ability(p) === "recluse" ? p.role : "good"}>Добро</option><option value={ability(p) === "spy" ? p.role : "evil"}>Зло</option></select></label>;
    })}</div>}</div>)}</>;
}
function registration(data: FormData): Record<string, string> {
  return Object.fromEntries(Array.from(data.entries()).filter(([key, value]) => key.startsWith("registration:") && value).map(([key, value]) => [key.slice("registration:".length), String(value)]));
}

function RegistrationForm({ view, grimoire, disabled, send, kind, title }: { view: GameView; grimoire: GameGrimoire; disabled: boolean; send: Send; kind: GameCommand["kind"]; title: string }) {
  return <form onSubmit={(e) => { e.preventDefault(); send({ kind, registration: registration(new FormData(e.currentTarget)) }); }}><h4>{title}</h4><p>{view.players.find((p) => p.id === view.pending?.playerId)?.name} → {view.players.find((p) => p.id === view.pending?.targetId)?.name}.</p><RegistrationFields grimoire={grimoire} /><button disabled={disabled}>{title}</button></form>;
}

function NightResolution({ view, grimoire, disabled, send }: { view: GameView; grimoire: GameGrimoire; disabled: boolean; send: Send }) {
  const step = grimoire.nightQueue?.[grimoire.nightIndex];
  if (!step) return <p>Ночной порядок завершён. Можно перейти к рассвету.</p>;
  const player = view.players.find((p) => p.id === step.playerId);
  const choice = grimoire.choices?.[step.playerId];
  return <form className="night-resolution" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); send({ kind: "night_resolve", playerId: step.playerId, targets: values(data, ["first", "second", "third"]), text: String(data.get("text") ?? ""), targetId: String(data.get("targetId") ?? ""), successorId: String(data.get("successorId") ?? ""), role: String(data.get("role") ?? ""), number: Number(data.get("number")), yes: data.get("yes") === "on", bluffs: values(data, ["dreamer-good", "dreamer-evil"]), registration: registration(data) }); }}>
    <h4>Ночной шаг {grimoire.nightIndex + 1} из {grimoire.nightQueue.length}: {player?.name} · {roleName(step.role)}</h4><p>{roleDescription(step.role)}</p>
    <p>Выбор игрока: {choice ? `${roleName(choice.role)}; ${(choice.targets ?? []).map((id) => view.players.find((p) => p.id === id)?.name).join(", ") || "без целей"}` : "ещё не отправлен"}.</p>
    <p className="field-help">Заполните поля текущей способности. Для Прачки, Библиотекаря и Сыщика — две цели и роль; для Гадалки — две цели; для Монаха, Отравителя, Беса, Дворецкого и Смотрителя воронов — одна цель. При отравлении или опьянении задайте ложный результат числом, ответом или ролью. Обязательный выбор отключившегося игрока не отправляется автоматически.</p>
    <div className="game-grid">{["first", "second", "third"].map((key, i) => <label key={key}>Цель {i + 1}<select name={key} defaultValue={choice?.targets?.[i] ?? ""} disabled={disabled}><PlayerOptions view={view} optional /></select></label>)}</div>
    {step.role === "dreamer" && <div className="game-grid"><label>Добрая роль Сновидца<select name="dreamer-good" required disabled={disabled}><RoleOptions good /></select></label><label>Злая роль Сновидца<select name="dreamer-evil" required disabled={disabled}>{playableRoles.filter((r) => r.team === "minion" || r.team === "demon").map((r) => <option value={r.id} key={r.id}>{r.nameRu}</option>)}</select></label></div>}
    <label>Узнанная или назначаемая роль<select name="role" defaultValue="" disabled={disabled}><RoleOptions optional /></select></label>
    <div className="game-grid"><label>Числовой результат<input name="number" type="number" min={0} max={20} defaultValue={0} disabled={disabled} /></label><label className="check"><input name="yes" type="checkbox" disabled={disabled} />Ответ «да»</label></div>
    <label>Дополнительная цель / перенаправление смерти<select name="targetId" defaultValue="" disabled={disabled}><PlayerOptions view={view} optional /></select></label>
    <label>Преемник / вторая дополнительная цель<select name="successorId" defaultValue="" disabled={disabled}><PlayerOptions view={view} optional /></select></label>
    {step.role === "chef" && <p className="field-help">Для Повара сторону Шпиона или Отшельника можно определить отдельно для каждой соседней пары.</p>}
    <RegistrationFields grimoire={grimoire} chef={step.role === "chef"} />
    <label>Адресный результат или пояснение<textarea name="text" rows={3} maxLength={2000} disabled={disabled} /></label>
    <p className="field-help">Поля цели перенаправления и преемника также используются специальными способностями. Указывайте решение согласно тексту текущего персонажа.</p><button disabled={disabled}>Разрешить этот ночной шаг</button>
  </form>;
}

function InformationList({ information, name }: { information: GameInformation[]; name: (id?: string) => string }) {
  return <>{information.length === 0 ? <p>Личной информации пока нет.</p> : <ol>{information.map((info, i) => <li key={i}>День {info.day} · {roleName(info.role)}{info.text && <p>{info.text}</p>}{info.targets?.length ? <p>Игроки: {info.targets.map(name).join(", ")}</p> : null}{info.learnedRole && <p>Роль: {roleName(info.learnedRole)}</p>}{info.number !== undefined && <p>Число: {info.number}</p>}{info.yes !== undefined && <p>Ответ: {info.yes ? "да" : "нет"}</p>}{info.bluffs?.length ? <p>Блефы: {info.bluffs.map(roleName).join(", ")}</p> : null}{info.grimoire && <details><summary>Увиденный Гримуар</summary><GrimoirePlayers players={info.grimoire} />{info.redHerring && <p>Ложная цель Гадалки: {name(info.redHerring)}.</p>}</details>}</li>)}</ol>}</>;
}

function eventText(event: GamePublicEvent, name: (id?: string) => string): string {
  const actor = name(event.playerId), target = name(event.targetId);
  switch (event.kind) {
    case "claim": return `${actor}: ${event.text}`;
    case "nominate": case "nomination": return `${actor} номинирует ${target}.`;
    case "slayer": return `${actor} заявляет выстрел в ${target}.`;
    case "traveler_join": return `${actor} вступает Странником: ${roleName(event.text)}.`;
    case "exile": return `${target !== "—" ? target : actor} получает решение об изгнании.`;
    case "resurrection": return `${actor} воскрешён.`;
    case "death": return `${actor} погибает.`;
    case "execution": return `${target !== "—" ? target : actor} казнён.`;
    case "vote": case "vote_counted": return `${actor}: ${event.yes ? "за" : "против"}.`;
    case "ballot": return `За ${target} подано ${event.number} голосов.`;
    case "slayer_result": return `Выстрел ${actor} в ${target} разрешён.`;
    case "winner": case "victory": return `Победило ${event.text === "good" ? "добро" : event.text === "evil" ? "зло" : event.text}.`;
    default: return event.text || `${actor}${event.targetId ? ` → ${target}` : ""}${event.number ? ` · ${event.number}` : ""}`;
  }
}

function StorytellerTools({ room, view, disabled, send }: { room: RoomView; view: GameView; disabled: boolean; send: Send }) {
  const [kind, setKind] = useState<GameCommand["kind"]>("traveler_action");
  const [role, setRole] = useState("");
  const actions: [GameCommand["kind"], string][] = [["traveler_action", "Способность Странника"], ["fabled_action", "Способность Сказочника"], ["resolve_ability", "Ответ Художнику / Учёному"], ["reaction", "Немедленная реакция персонажа"], ["madness", "Нарушение помешательства"], ["arbitrary_deaths", "Смерти после создания Демона Ведьмой"], ["abnormal", "Ненормальный результат для Математика"], ["bmr_resolve", "Решение о смерти Лудильщика / Миротворца"]];
  const roles = kind === "traveler_action" ? travelerRoles : kind === "fabled_action" ? fabledRoles : playableRoles;
  if (view.phase === "fiddler") return <div className="storyteller-tools"><p>Игроки голосуют в состязании Скрипача. Остальные способности приостановлены.</p><button disabled={disabled} onClick={() => send({ kind: "fiddler_resolve" })}>Завершить выбор Скрипача и определить победителя</button></div>;
  return <div className="storyteller-tools">
    {room.travellerRequests.length > 0 && <details open><summary>Принять Странника</summary><p>Публична только роль. Сторону видят Странник и Рассказчик. Злой Странник узнаёт Демона.</p>{room.travellerRequests.map((request) => <form key={request.user.id} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "admit_traveler", playerId: request.user.id, role: String(data.get("role")), yes: data.get("evil") === "on" }); }}><h4>{request.user.login}</h4><label>Публичная роль<select name="role" disabled={disabled} required>{travelerRoles.map((r) => <option value={r.id} key={r.id}>{r.nameRu}</option>)}</select></label><label className="check"><input type="checkbox" name="evil" disabled={disabled} />Злая сторона (секретно)</label><button disabled={disabled}>Принять {request.user.login}</button></form>)}</details>}
    <details><summary>Сказочники</summary><p>Сказочник меняет правила стола и объявляется публично. Решения, зависящие от поведения людей, подтверждает Рассказчик.</p>{fabledRoles.map((r) => <div key={r.id}><p><strong>{r.nameRu}</strong>: {r.abilityRu}</p><button disabled={disabled} aria-pressed={view.fabled?.includes(r.id) ?? false} onClick={() => send({ kind: "fabled", role: r.id, yes: !view.fabled?.includes(r.id) })}>{view.fabled?.includes(r.id) ? "Убрать" : "Добавить"} {r.nameRu}</button></div>)}</details>
    <details><summary>Разрешить особую способность или последствие</summary><form key={kind} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind, playerId: String(data.get("playerId") ?? ""), targetId: String(data.get("targetId") ?? ""), role: String(data.get("role") ?? ""), targets: kind === "arbitrary_deaths" ? data.getAll("arbitrary-targets").map(String) : kind === "fabled_action" && role === "duchess" && data.getAll("visitors").length ? data.getAll("visitors").map(String) : values(data, ["first", "second", "third"]), text: kind === "fabled_action" && role === "fibbin" && data.get("replacement-kind") === "role" ? String(data.get("replacement-role") ?? "") : String(data.get("text") ?? ""), number: Number(data.get("number") ?? 0), yes: data.get("yes") === "on", registration: kind === "resolve_ability" ? { truth: String(data.get("truth") ?? "false"), first: String(data.get("truth-first") ?? "false"), second: String(data.get("truth-second") ?? "false") } : kind === "fabled_action" && role === "fibbin" ? { kind: String(data.get("replacement-kind") ?? "text") } : registration(data) }); }}>
      <label>Решение<select value={kind} onChange={(event) => { setKind(event.target.value as GameCommand["kind"]); setRole(""); }} disabled={disabled}>{actions.map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label>
      <label>Чей персонаж / получатель информации<select name="playerId" disabled={disabled}><PlayerOptions view={view} optional /></select></label>
      <label>Способность персонажа<select name="role" value={role} onChange={(event) => setRole(event.target.value)} disabled={disabled}><option value="">Не требуется</option>{roles.map((r) => <option value={r.id} key={r.id}>{r.nameRu}</option>)}</select></label><p>{roleDescription(role)}</p>
      <label>Цель последствия / штрафа<select name="targetId" disabled={disabled}><PlayerOptions view={view} optional /></select></label>
      <div className="game-grid">{["first", "second", "third"].map((key, index) => <label key={key}>Цель {index + 1}<select name={key} disabled={disabled}><PlayerOptions view={view} optional /></select></label>)}</div>
      {kind === "fabled_action" && role === "fibbin" && <label>Какую информацию заменить<select name="replacement-kind" disabled={disabled}><option value="number">Число</option><option value="boolean">Ответ да / нет</option><option value="role">Узнанная роль</option><option value="text">Текст</option><option value="pair">Пара игроков</option></select></label>}
      {kind === "fabled_action" && role === "fibbin" && <label>Ложная узнанная роль (при замене роли)<select name="replacement-role" disabled={disabled}><RoleOptions /></select></label>}
      {kind === "arbitrary_deaths" && <label>Игроки, которые умирают этой ночью<select name="arbitrary-targets" multiple size={Math.min(view.players.length, 8)} disabled={disabled}>{view.players.filter((p) => p.alive).map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label>}
      {kind === "fabled_action" && role === "duchess" && <p className="field-help">Днём запишите посетителей. Следующей ночью выберите одного из них в поле получателя, укажите ложное число 0–3 и примените решение: остальные двое получат истинное число.</p>}
      {kind === "fabled_action" && role === "duchess" && ["day", "nominations", "voting", "execution"].includes(view.phase) && <label>Посетители Герцогини (днём)<select name="visitors" multiple size={Math.min(view.players.length, 8)} disabled={disabled}>{view.players.map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label>}
      {kind === "resolve_ability" && <><p className="field-help">Для Художника запишите вопрос и его фактическую истинность; отметка «Да» задаёт выданный ответ при опьянении, отравлении или Вортоксе. Для Учёного запишите ровно два утверждения на разных строках и оцените каждое.</p>{[["truth", "Истинность вопроса Художника"], ["truth-first", "Первое утверждение Учёного"], ["truth-second", "Второе утверждение Учёного"]].map(([id, label]) => <label key={id}>{label}<select name={id} disabled={disabled}><option value="true">Истина</option><option value="false">Ложь</option></select></label>)}</>}
      {view.grimoire && <RegistrationFields grimoire={view.grimoire} />}
      <label>Информация, заявление или пояснение<textarea name="text" maxLength={2000} rows={3} disabled={disabled} /></label><label>Число<input name="number" type="number" min={kind === "fabled_action" && role === "sentinel" ? -1 : 0} max={20} defaultValue={0} disabled={disabled} /></label><label className="check"><input name="yes" type="checkbox" disabled={disabled} />Да / подтверждено / применить последствие</label><button disabled={disabled}>Применить решение Рассказчика</button>
    </form></details>
  </div>;
}

function PublicAbilities({ view, disabled, send }: { view: GameView; disabled: boolean; send: Send }) {
  return <details><summary>Заявления и особые дневные действия</summary><p className="field-help">Формы одинаковы для всех персонажей. Публичное заявление не подтверждает вашу настоящую способность.</p>
    {view.players.some((p) => p.travelerRole === "beggar" && !p.exiled) && <form onSubmit={(event) => { event.preventDefault(); send({ kind: "donate_vote", targetId: String(new FormData(event.currentTarget).get("target")) }); }}><label>Передать свой посмертный голос Нищему<select name="target" required disabled={disabled}>{view.players.filter((p) => p.travelerRole === "beggar" && !p.exiled).map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><button disabled={disabled}>Передать оставшийся посмертный голос</button></form>}
    {view.fabled?.includes("duchess") && <div className="toolbar"><button disabled={disabled} onClick={() => send({ kind: "duchess_visit", yes: true })}>Посетить Герцогиню</button><button disabled={disabled} onClick={() => send({ kind: "duchess_visit", yes: false })}>Отменить визит к Герцогине</button></div>}
    <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "gossip", text: String(data.get("text")) }); }}><label>Публичная сплетня<textarea name="text" required maxLength={2000} disabled={disabled} /></label><button disabled={disabled}>Заявить сплетню</button></form>
    <form onSubmit={(event) => { event.preventDefault(); send({ kind: "moonchild", targetId: String(new FormData(event.currentTarget).get("target")) }); }}><label>Публичный выбор Лунного дитя<select name="target" disabled={disabled} required><PlayerOptions view={view} /></select></label><button disabled={disabled}>Объявить выбор</button></form>
    <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "ability", role: String(data.get("role")), text: String(data.get("text")) }); }}><label>Приватное обращение<select name="role" disabled={disabled}><option value="artist">Вопрос Художника</option><option value="savant">Два утверждения Учёного</option></select></label><label>Вопрос или пояснение<textarea name="text" maxLength={2000} rows={2} disabled={disabled} /></label><button disabled={disabled}>Передать Рассказчику</button></form>
    <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); const assignments: GameAssignment[] = [1, 2, 3, 4, 5].flatMap((n) => { const playerId = String(data.get(`juggle-player-${n}`) ?? ""); const role = String(data.get(`juggle-role-${n}`) ?? ""); return playerId && role ? [{ playerId, role }] : []; }); send({ kind: "juggle", assignments }); }}><h4>Публичное жонглирование: до пяти пар</h4>{[1, 2, 3, 4, 5].map((n) => <div className="game-grid" key={n}><label>Игрок {n}<select name={`juggle-player-${n}`} disabled={disabled}><PlayerOptions view={view} optional /></select></label><label>Предполагаемая роль {n}<select name={`juggle-role-${n}`} disabled={disabled}><RoleOptions optional /></select></label></div>)}<button disabled={disabled}>Объявить жонглирование</button></form>
  </details>;
}

function PrivateReminders({ grimoire, name }: { grimoire: GameGrimoire; name: (id?: string) => string }) {
  const bmr = grimoire.bmr, snv = grimoire.snv, extra = grimoire.extra;
  const effects: Record<string, string> = { drunk: "опьянение", poison: "отравление", protected: "защита", safe: "защита от казни", night_safe: "защита от ночной смерти", execution_safe: "защита от смерти при казни", exorcised: "пропуск действия Демона", immortal: "не может умереть" };
  return <details><summary>Закрытые метки и ожидающие последствия</summary>
    {bmr?.effects?.map((effect, index) => <p key={index}>{name(effect.target)}: {effects[effect.kind] ?? effect.kind} от {roleName(effect.sourceRole)} ({name(effect.source)}), до заката {effect.untilDusk}.</p>)}
    {Object.entries(bmr?.grandchildren ?? {}).map(([source, target]) => <p key={source}>Внук {name(source)}: {name(target)}.</p>)}
    {Object.entries(bmr?.moonchildPending ?? {}).filter(([, pending]) => pending).map(([id]) => <p key={id}>Ожидается публичный выбор Лунного дитя: {name(id)}.</p>)}
    {bmr?.mastermindId && <p>Дополнительный день Кукловода: {bmr.mastermindDay}; источник {name(bmr.mastermindId)}.</p>}
    {Object.entries(snv?.abilities ?? {}).map(([id, role]) => <p key={id}>Дополнительная способность {name(id)}: {roleName(role)}.</p>)}
    {Object.entries(snv?.reactions ?? {}).map(([id, role]) => <p key={id}>Ожидается последствие {roleName(role)}: {name(id)}. Используйте форму немедленной реакции.</p>)}
    {Object.entries(snv?.madness ?? {}).map(([id, selection]) => <p key={id}>Помешательство {name(selection.target)}: {roleName(selection.role)}; источник {name(id)}, день {selection.day}.</p>)}
    {Object.entries(snv?.curses ?? {}).map(([id, selection]) => <p key={id}>Проклятие {name(id)}: цель {name(selection.target)}, день {selection.day}.</p>)}
    {Object.entries(snv?.twins ?? {}).map(([source, target]) => <p key={source}>Близнецы: {name(source)} и {name(target)}.</p>)}
    {snv?.arbitraryNight ? <p>Ночь {snv.arbitraryNight}: после создания Демона требуется разрешить произвольные смерти.</p> : null}
    {extra?.sober && <p>Бариста: {name(extra.sober)} трезв и получает правдивую информацию.</p>}
    {extra?.double && <p>Бариста: {name(extra.double)} действует дважды.</p>}
    {extra?.bone && <p>Собиратель костей вернул способность {name(extra.bone)}.</p>}
    {extra?.fabledState?.fibbinTarget && <p>Выдумщик: следующая информация {name(extra.fabledState.fibbinTarget)} будет заменена ({extra.fabledState.fibbinKind}).</p>}
    {extra?.revolutionary?.length ? <p>Революционер: защищённая пара {extra.revolutionary.map(name).join(" и ")}; ложная регистрация {extra.used?.revolutionary ? "уже использована" : "ещё доступна"}.</p> : null}
    {extra?.duchess?.length ? <p>Посетители Герцогини: {extra.duchess.map(name).join(", ")}.</p> : null}
    {extra?.fiddler?.length ? <p>Скрипач: финальный выбор между {extra.fiddler.map(name).join(" и ")}.</p> : null}
    {!bmr && !snv && !extra && <p>Дополнительных меток пока нет.</p>}
  </details>;
}

function StartPreparation({ room, canStart, disabled, action, change, onView }: { room: RoomView; canStart: boolean; disabled: boolean; action: Perform; change: Change; onView: (view: GameView | null) => void }) {
  const players: GamePlayer[] = room.participants.filter((p) => p.user.id !== room.storytellerId).map((p, i) => ({ id: p.user.id, name: p.user.login, seat: i, role: "", shownRole: "", alignment: "", alive: true, publicAlive: true, ghostVote: true, poisoned: false, protected: false, virginUsed: false, slayerUsed: false }));
  const grimoire: GameGrimoire = { players, information: {}, nightQueue: [], nightIndex: 0, choices: {}, bluffs: [], redHerring: "" };
  const preview: GameView = { phase: "preparation", day: 0, players, history: [], blockVotes: 0, tied: false };
  const start = (body: object) => void action(async () => { onView(await change<GameView>(`/rooms/${room.room.id}/game/start`, "POST", body)); });
  return <div className="game-panel"><h3>Начало партии</h3><p>Все игроки получат случайные места на сервере, включая участников не в сети. Рассказчик не занимает игровое место.</p>{!canStart ? <p>Начало подготовки объявит {room.room.mode === "human_storyteller" ? "Рассказчик" : "создатель комнаты"}.</p> : players.length > 15 && room.room.mode === "human_storyteller" ? <><p>До старта состава из 16–20 участников назначьте 5–15 обычных персонажей и роли Странников остальным. После жеребьёвки порядок мест сохранится.</p><Setup view={preview} grimoire={grimoire} script={room.room.script} disabled={disabled} submitLabel="Сохранить состав и начать подготовку" send={(command) => start({ assignments: command.assignments, bluffs: command.bluffs, redHerring: command.redHerring })} /></> : <button disabled={disabled} onClick={() => start({})}>Начать подготовку партии</button>}</div>;
}
