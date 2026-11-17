"use client";

import { useState, type FormEvent } from "react";
import type { GameAssignment, GameCommand, GameGrimoire, GameInformation, GamePlayer, GamePublicEvent, GameView, RoomView } from "../lib/contracts/generated";
import { alignmentName, roleDescription, roleName, troubleBrewingRoles } from "../lib/roles";

const phases: Record<string, string> = { preparation: "Подготовка", first_night: "Первая ночь", night: "Ночь", dawn: "Рассвет", day: "День", nominations: "Номинации", nomination_pending: "Решение по номинации", voting: "Голосование", execution: "Казнь", dusk: "Закат", finished: "Партия завершена" };
const nextPhase: Record<string, string> = { preparation: "Начать первую ночь", first_night: "Перейти к рассвету", night: "Перейти к рассвету", dawn: "Объявить день", day: "Открыть номинации", nominations: "Закрыть номинации", execution: "Перейти к закату", dusk: "Начать следующую ночь" };
type Change = <T>(path: string, method?: string, body?: object) => Promise<T>;
type Perform = (task: () => Promise<void>) => Promise<void>;
type Send = (command: GameCommand) => void;

function RoleOptions({ optional = false, townsfolk = false, good = false }: { optional?: boolean; townsfolk?: boolean; good?: boolean }) {
  return <>{optional && <option value="">Не выбрано</option>}{troubleBrewingRoles.filter((r) => (!townsfolk || r.team === "townsfolk") && (!good || r.team === "townsfolk" || r.team === "outsider")).map((role) => <option key={role.id} value={role.id}>{role.nameRu}</option>)}</>;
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
  if (room.room.script !== "trouble_brewing") return <p>Игровое ядро этого этапа поддерживает сценарий «Тучи сгущаются».</p>;
  if (view === undefined) return <p role="status">Загружаем состояние партии…</p>;
  if (!view) return <div className="game-panel"><h3>Начало партии</h3><p>Все игроки получат случайные места на сервере, включая участников не в сети. Рассказчик не занимает игровое место.</p>{canStart ? <button disabled={disabled} onClick={() => void action(async () => { onView(await change<GameView>(`/rooms/${room.room.id}/game/start`, "POST", {})); })}>Начать подготовку партии</button> : <p>Начало подготовки объявит {room.room.mode === "human_storyteller" ? "Рассказчик" : "создатель комнаты"}.</p>}</div>;

  const name = (id?: string) => view.players.find((p) => p.id === id)?.name ?? "—";
  const playing = view.players.some((p) => p.id === userId);
  const finished = !!view.winner;
  const night = view.phase === "night" || view.phase === "first_night";
  const ballot = view.ballot;
  const self = view.self;
  return <div className="game-panel" aria-labelledby="game-title">
    <div className="toolbar"><h3 id="game-title">Городская площадь</h3><p role="status">{phases[view.phase] ?? view.phase} · день {view.day}</p></div>
    {view.winner && <p className="winner" role="status">Победило {view.winner === "good" ? "добро" : "зло"}.</p>}
    {room.room.mode === "program_storyteller" && <p>Места сохранены. Автоматическое ведение будет доступно на этапе 6; партия остаётся в подготовке.</p>}
    <ol className="town-circle" aria-label="Игроки по часовой стрелке">{view.players.map((p) => <li key={p.id} className={p.alive ? "" : "dead"}>
      <span className="seat-number" aria-hidden="true">{p.seat + 1}</span><strong>{p.name}{p.id === userId && " · вы"}</strong><span>{p.alive ? "Жив" : "Мёртв"}{!p.alive && (p.ghostVote ? " · посмертный голос сохранён" : " · посмертный голос потрачен")}</span>
    </li>)}</ol>
    <p>{view.blockId ? `На плахе: ${name(view.blockId)} · ${view.blockVotes} голосов` : "На плахе никого нет"}{view.tied ? " · равенство голосов, казни пока нет" : ""}.</p>
    {view.pending && <p role="status">{name(view.pending.playerId)} {view.pending.kind === "slayer" ? "заявляет выстрел в" : "номинирует"} {name(view.pending.targetId)}. Рассказчик разрешает действие.</p>}
    {self && <details className="private-card"><summary>Ваш персонаж и личная информация</summary><h4>{roleName(self.role)} · {alignmentName(self.alignment)}</h4><p>{roleDescription(self.role)}</p>{self.choice && <p>Последний отправленный выбор: {roleName(self.choice.role)}; {self.choice.targets?.map(name).join(", ") || "без целей"}.</p>}
      <InformationList information={self.information ?? []} name={name} />
    </details>}
    {ballot && <div className="ballot" aria-labelledby="ballot-title"><h4 id="ballot-title">Голосование за {name(ballot.nomineeId)}</h4><p>Номинирует {name(ballot.nominatorId)}. Порог: {ballot.threshold}. Подсчитано «за»: {ballot.votes}.</p><p role="status">{ballot.index < ballot.order.length ? `Следующий голос: ${name(ballot.order[ballot.index])}` : "Подсчёт завершён"}</p>
      <ol>{ballot.order.map((id, index) => <li key={id} aria-current={index === ballot.index ? "step" : undefined}>{name(id)}: {index < ballot.index ? ballot.counted[id] ? "за" : "против" : ballot.hands[id] ? "рука поднята" : "рука опущена"}</li>)}</ol>
      {playing && !finished && <div className="toolbar"><button disabled={disabled || userId in ballot.counted || (!view.players.find((p) => p.id === userId)?.alive && !view.players.find((p) => p.id === userId)?.ghostVote)} aria-pressed={!!ballot.hands[userId]} onClick={() => send({ kind: "vote", yes: !ballot.hands[userId] })}>{ballot.hands[userId] ? "Опустить руку" : "Поднять руку"}</button><p className="field-help">Голос фиксируется, когда Рассказчик доходит до вашего места. Дворецкий голосует, только если его хозяин держит руку поднятой.</p></div>}
      {storyteller && <button disabled={disabled} onClick={() => send({ kind: "count_vote" })}>Подсчитать следующий голос</button>}
    </div>}
    {playing && !finished && room.room.mode === "human_storyteller" && <div className="game-actions">
      {view.phase === "nominations" && <form onSubmit={(e) => { e.preventDefault(); send({ kind: "nominate", targetId: String(new FormData(e.currentTarget).get("target")) }); }}><label>Кого номинировать<select name="target" required disabled={disabled}><PlayerOptions view={view} /></select></label><button disabled={disabled}>Номинировать</button></form>}
      {(["day", "nominations", "voting", "execution"].includes(view.phase)) && <details><summary>Публичное действие Истребителя</summary><p className="field-help">Любой игрок может заявить это действие для блефа. Результат определяет сервер.</p><form onSubmit={(e) => { e.preventDefault(); send({ kind: "slayer", targetId: String(new FormData(e.currentTarget).get("target")) }); }}><label>Цель выстрела<select name="target" required disabled={disabled}><PlayerOptions view={view} /></select></label><button disabled={disabled || !!view.pending}>Заявить выстрел</button></form></details>}
      {night && <details><summary>Отправить ночной выбор Рассказчику</summary><p className="field-help">Выбор приватен. Возможность отправить его не подтверждает настоящую роль. Рассказчик разрешает действия в ночном порядке.</p><form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); send({ kind: "night_choice", role: nightRole, targets: values(data, ["first", "second"]) }); }}><label>Заявленная способность<select value={nightRole} onChange={(e) => setNightRole(e.target.value)} disabled={disabled}><RoleOptions /></select></label><p>{roleDescription(nightRole)}</p><label>Первая цель<select name="first" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional /></select></label><label>Вторая цель (для Гадалки)<select name="second" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional /></select></label><button disabled={disabled}>Отправить ночной выбор</button></form></details>}
      <form onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const text = String(new FormData(form).get("text")); void action(async () => { onView(await change<GameView>(`/rooms/${room.room.id}/game/commands`, "POST", { kind: "claim", text })); form.reset(); }); }}><label>Публичное заявление<textarea name="text" required maxLength={2000} rows={2} disabled={disabled} placeholder="Ваше заявление о роли или действии" /></label><button disabled={disabled}>Опубликовать заявление</button></form>
    </div>}
    {storyteller && view.grimoire && <details className="grimoire" open><summary>Закрытый Гримуар Рассказчика</summary><p className="field-help">Эти сведения получает только отдельный Рассказчик. Фактическая смерть ночью объявляется игрокам на рассвете.</p>
      {view.phase === "preparation" && <Setup key={view.grimoire.players.map((p) => `${p.id}:${p.role}`).join(",")} view={view} grimoire={view.grimoire} disabled={disabled} send={send} />}
      <GrimoirePlayers players={view.grimoire.players} />
      <details><summary>Выданная игрокам информация</summary>{Object.entries(view.grimoire.information ?? {}).map(([id, information]) => <div key={id}><h4>{name(id)}</h4><InformationList information={information} name={name} /></div>)}</details>
      {view.grimoire.bluffs?.length > 0 && <p>Блефы Демона: {view.grimoire.bluffs.map(roleName).join(", ")}. Ложная цель: {name(view.grimoire.redHerring)}.</p>}
      {night && <NightResolution key={`${view.day}:${view.grimoire.nightIndex}`} view={view} grimoire={view.grimoire} disabled={disabled} send={send} />}
      {view.pending && <RegistrationForm view={view} grimoire={view.grimoire} disabled={disabled} send={send} kind={view.pending.kind === "slayer" ? "resolve_slayer" : "resolve_nomination"} title={view.pending.kind === "slayer" ? "Разрешить публичный выстрел" : "Разрешить номинацию и способность Девственницы"} />}
      {!finished && !view.pending && nextPhase[view.phase] && <button disabled={disabled} onClick={() => send({ kind: "advance" })}>{nextPhase[view.phase]}</button>}
    </details>}
    <details className="public-history"><summary>Публичная история партии ({view.history?.length ?? 0})</summary><ol>{view.history?.map((event, i) => <li key={i}>День {event.day}: {eventText(event, name)}</li>)}</ol></details>
    <details><summary>Способности сценария</summary><dl>{troubleBrewingRoles.map((role) => <div key={role.id}><dt><a href={role.source.url} target="_blank" rel="noreferrer">{role.nameRu}</a></dt><dd>{role.abilityRu}</dd></div>)}</dl></details>
  </div>;
}

function Setup({ view, grimoire, disabled, send }: { view: GameView; grimoire: GameGrimoire; disabled: boolean; send: Send }) {
  const [roles, setRoles] = useState<Record<string, string>>(() => Object.fromEntries(grimoire.players.map((p) => [p.id, p.role])));
  function configure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const assignments: GameAssignment[] = view.players.map((p) => ({ playerId: p.id, role: roles[p.id], ...(roles[p.id] === "drunk" ? { shownRole: String(data.get(`shown:${p.id}`)) } : {}) }));
    send({ kind: "configure", assignments, bluffs: values(data, ["bluff1", "bluff2", "bluff3"]), redHerring: String(data.get("redHerring")) });
  }
  return <form className="game-setup" onSubmit={configure}><h4>Состав партии</h4><p>Назначьте неповторяющиеся роли с подходящим для числа игроков составом. Барон добавляет двух Чужаков вместо двух горожан. Пьянице показывается отсутствующий горожанин.</p>
    {view.players.map((p) => <div className="assignment" key={p.id}><label>Роль: {p.name}<select value={roles[p.id] ?? ""} required disabled={disabled} onChange={(e) => setRoles((previous) => ({ ...previous, [p.id]: e.target.value }))}><RoleOptions optional /></select></label>{roles[p.id] === "drunk" && <label>Что показывается Пьянице {p.name}<select name={`shown:${p.id}`} defaultValue={grimoire.players.find((player) => player.id === p.id)?.shownRole || "chef"} required disabled={disabled}><RoleOptions townsfolk /></select></label>}</div>)}
    <div className="game-grid">{[1, 2, 3].map((n) => <label key={n}>Блеф Демона {n}<select name={`bluff${n}`} defaultValue={grimoire.bluffs?.[n - 1] ?? ""} required disabled={disabled}><RoleOptions optional good /></select></label>)}</div>
    <label>Ложная цель для Гадалки (добрый игрок)<select name="redHerring" defaultValue={grimoire.redHerring || ""} disabled={disabled}><PlayerOptions view={view} optional /></select></label><p className="field-help">Укажите цель, если в составе есть Гадалка или Пьяница с показанной ролью Гадалки.</p><button disabled={disabled}>Сохранить состав и секреты</button>
  </form>;
}

function GrimoirePlayers({ players }: { players: GamePlayer[] }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Прокручиваемая таблица Гримуара"><table className="grimoire-table"><caption>Настоящие роли и эффекты</caption><thead><tr><th scope="col">Игрок</th><th scope="col">Настоящая роль</th><th scope="col">Показанная роль</th><th scope="col">Состояние</th></tr></thead><tbody>{players.map((p) => <tr key={p.id}><th scope="row">{p.seat + 1}. {p.name}</th><td>{roleName(p.role)}<br />{alignmentName(p.alignment)}</td><td>{roleName(p.shownRole)}</td><td>{p.alive ? "Жив" : "Мёртв"} · публично {p.publicAlive ? "жив" : "мёртв"}{p.role === "drunk" && " · пьян"}{p.poisoned && " · отравлен"}{p.protected && " · защищён"}{p.masterId && ` · хозяин: ${players.find((master) => master.id === p.masterId)?.name}`}{!p.ghostVote && " · голос потрачен"}{p.virginUsed && " · способность Девственницы использована"}{p.slayerUsed && " · выстрел использован"}</td></tr>)}</tbody></table></div>;
}

function RegistrationFields({ grimoire, chef = false }: { grimoire: GameGrimoire; chef?: boolean }) {
  const players = grimoire.players;
  return <>{players.filter((p) => p.role === "spy" || p.role === "recluse").map((p) => <div key={p.id}><label>Регистрация {p.name}<select name={`registration:${p.id}`} defaultValue="" disabled={p.poisoned}><option value="">Настоящая роль и сторона</option><option value={p.role === "spy" ? "good" : "evil"}>Только {p.role === "spy" ? "добрая" : "злая"} сторона</option>{troubleBrewingRoles.filter((role) => p.role === "spy" ? role.team === "townsfolk" || role.team === "outsider" : role.team === "minion" || role.team === "demon").map((role) => <option key={role.id} value={role.id}>{role.nameRu}</option>)}</select></label>
    {chef && !p.poisoned && <div className="game-grid">{[-1, 1].map((direction) => {
      const index = players.findIndex((player) => player.id === p.id);
      const neighbor = players[(index + direction + players.length) % players.length];
      return <label key={neighbor.id}>Сторона {p.name} для пары с {neighbor.name}<select name={`registration:${p.id}|${neighbor.id}`} defaultValue=""><option value="">Как в общей регистрации</option><option value={p.role === "recluse" ? p.role : "good"}>Добро</option><option value={p.role === "spy" ? p.role : "evil"}>Зло</option></select></label>;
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
  return <form className="night-resolution" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); send({ kind: "night_resolve", playerId: step.playerId, targets: values(data, ["first", "second"]), targetId: String(data.get("targetId") ?? ""), successorId: String(data.get("successorId") ?? ""), role: String(data.get("role") ?? ""), number: Number(data.get("number")), yes: data.get("yes") === "on", registration: registration(data) }); }}>
    <h4>Ночной шаг {grimoire.nightIndex + 1} из {grimoire.nightQueue.length}: {player?.name} · {roleName(step.role)}</h4><p>{roleDescription(step.role)}</p>
    <p>Выбор игрока: {choice ? `${roleName(choice.role)}; ${(choice.targets ?? []).map((id) => view.players.find((p) => p.id === id)?.name).join(", ") || "без целей"}` : "ещё не отправлен"}.</p>
    <p className="field-help">Заполните поля текущей способности. Для Прачки, Библиотекаря и Сыщика — две цели и роль; для Гадалки — две цели; для Монаха, Отравителя, Беса, Дворецкого и Смотрителя воронов — одна цель. При отравлении или опьянении задайте ложный результат числом, ответом или ролью. Обязательный выбор отключившегося игрока не отправляется автоматически.</p>
    <div className="game-grid">{["first", "second"].map((key, i) => <label key={key}>Цель {i + 1}<select name={key} defaultValue={choice?.targets?.[i] ?? ""} disabled={disabled}><PlayerOptions view={view} optional /></select></label>)}</div>
    <label>Узнанная роль<select name="role" defaultValue="" disabled={disabled}><RoleOptions optional /></select></label>
    <div className="game-grid"><label>Числовой результат<input name="number" type="number" min={0} max={20} defaultValue={0} disabled={disabled} /></label><label className="check"><input name="yes" type="checkbox" disabled={disabled} />Ответ «да»</label></div>
    <label>Цель перенаправления смерти Мэра<select name="targetId" defaultValue="" disabled={disabled}><PlayerOptions view={view} optional /></select></label>
    <label>Приспешник, который станет Бесом при его самосмерти<select name="successorId" defaultValue="" disabled={disabled}><PlayerOptions view={view} optional /></select></label>
    {step.role === "chef" && <p className="field-help">Для Повара сторону Шпиона или Отшельника можно определить отдельно для каждой соседней пары.</p>}
    <RegistrationFields grimoire={grimoire} chef={step.role === "chef"} />
    <p className="field-help">Адресное пояснение можно отправить игроку в личной беседе.</p><button disabled={disabled}>Разрешить этот ночной шаг</button>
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
    case "death": return `${actor} погибает.`;
    case "execution": return `${target !== "—" ? target : actor} казнён.`;
    case "vote": case "vote_counted": return `${actor}: ${event.yes ? "за" : "против"}.`;
    case "ballot": return `За ${target} подано ${event.number} голосов.`;
    case "slayer_result": return `Выстрел ${actor} в ${target} разрешён.`;
    case "winner": case "victory": return `Победило ${event.text === "good" ? "добро" : event.text === "evil" ? "зло" : event.text}.`;
    default: return event.text || `${actor}${event.targetId ? ` → ${target}` : ""}${event.number ? ` · ${event.number}` : ""}`;
  }
}
