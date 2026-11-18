"use client";

import { useState } from "react";
import type { GameCommand, GameStatement, GameView, RoomView } from "../lib/contracts/generated";
import { playableRoles, roleName, travelerRoles } from "../lib/roles";

type Send = (command: GameCommand) => void;
type Props = { view: GameView; disabled: boolean; send: Send; room: RoomView };

function PlayerSelect({ view, name, disabled, optional = false }: { view: GameView; name: string; disabled: boolean; optional?: boolean }) {
  return <select name={name} disabled={disabled}>{optional && <option value="">Не выбрано</option>}{view.players.map((p) => <option key={p.id} value={p.id}>{p.seat + 1}. {p.name}</option>)}</select>;
}

export default function ProgramTools({ view, disabled, send, room }: Props) {
  const arbitration = view.arbitration;
  const [kind, setKind] = useState<GameStatement["kind"]>("role");
  const [purpose, setPurpose] = useState("voice_claim");
  if (!arbitration || view.winner) return null;
  const night = ["first_night", "night"].includes(view.phase);
  const day = ["day", "nominations", "voting", "execution"].includes(view.phase);
  return <section aria-label="Программный Рассказчик">
    <p role="status">{arbitration.message}</p>
    {arbitration.note && <p role="status">{arbitration.note}</p>}
    {arbitration.moderator && !view.winner && <div className="toolbar">
      <button disabled={disabled || arbitration.paused} onClick={() => send({ kind: "advance" })}>{night ? "Завершить общий ночной шаг" : view.ballot ? "Подсчитать следующий голос" : view.pending ? "Разрешить публичную заявку" : view.phase === "day" ? "Открыть номинации" : view.phase === "nominations" ? "Завершить номинации и провести казнь" : "Продолжить партию"}</button>
      <button disabled={disabled || arbitration.paused} onClick={() => send({ kind: "pause" })}>Техническая пауза</button>
      <button disabled={disabled || !arbitration.paused} onClick={() => send({ kind: "resume" })}>Завершить техническую паузу</button>
      <button disabled={disabled || !arbitration.paused} onClick={() => send({ kind: "retry_step" })}>Повторить незавершённый шаг после уточнения</button>
    </div>}
    {night && !view.winner && <details open><summary>Личные ночные заявки</summary>
      <p>Формы одинаковы у всех. Добавьте выбор для каждой способности, которой хотите воспользоваться. Для пропуска необязательной способности отправьте заявку без целей. При двойном действии сохраните две заявки по порядку. До подтверждения можно очистить список. Обязательный выбор за отключившегося участника программа не делает.</p>
      <ol>{arbitration.orders.map((order, i) => <li key={i}>{roleName(order.ability || order.role || "")}: {(order.targets ?? []).map((id) => view.players.find((p) => p.id === id)?.name).join(", ") || "без целей"}{order.role && order.role !== order.ability && `; ${roleName(order.role)}`}{order.yes && "; использовать"}</li>)}</ol>
      <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "night_choice", ability: String(data.get("ability")), role: String(data.get("role") ?? ""), targets: ["first", "second", "third"].map((key) => String(data.get(key) ?? "")).filter(Boolean), yes: data.get("yes") === "on" }); }}>
        <label>Заявленная способность<select name="ability" disabled={disabled || arbitration.ready}>{playableRoles.map((r) => <option key={r.id} value={r.id}>{r.nameRu}</option>)}</select></label><p>Для обмена Цирюльника Демон сохраняет заявку со способностью «Цирюльник» и двумя целями либо без целей для отказа от обмена.</p>
        <div className="game-grid">{["first", "second", "third"].map((name, i) => <label key={name}>Цель {i + 1}<PlayerSelect view={view} name={name} disabled={disabled || arbitration.ready} optional /></label>)}</div>
        <label>Выбранная / угаданная роль (Философ, Игрок, Ведьма, Цереновус, Придворный)<select name="role" disabled={disabled || arbitration.ready}><option value="">Не требуется</option>{playableRoles.map((r) => <option key={r.id} value={r.id}>{r.nameRu}</option>)}</select></label>
        <label className="check"><input name="yes" type="checkbox" disabled={disabled || arbitration.ready} />Использовать необязательную способность (Профессор, Ассасин, Придворный)</label>
        <button disabled={disabled || arbitration.ready}>Добавить личную заявку</button>
      </form>
      <div className="toolbar"><button disabled={disabled || arbitration.ready} onClick={() => send({ kind: "clear_orders" })}>Очистить мои заявки</button><button disabled={disabled} aria-pressed={arbitration.ready} onClick={() => send({ kind: "night_ready", yes: !arbitration.ready })}>{arbitration.ready ? "Изменить мои заявки" : "Мои ночные заявки готовы"}</button></div>
      <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "visit_consent", targetId: String(data.get("visitor")), yes: data.get("yes") === "on" }); }}><label>Согласие на визит заявленной Куртизанки<PlayerSelect view={view} name="visitor" disabled={disabled || arbitration.ready} /></label><label className="check"><input name="yes" type="checkbox" disabled={disabled || arbitration.ready} />Я согласен на визит этого игрока этой ночью</label><button disabled={disabled || arbitration.ready}>Сохранить моё согласие / отказ</button><p>Согласие не подтверждает настоящую роль посетителя. При действующей способности вы оба можете умереть.</p></form>
      {Object.entries(arbitration.consents).map(([id, yes]) => <p key={id}>Визит {view.players.find((p) => p.id === id)?.name}: {yes ? "вы согласились" : "вы отказались"}.</p>)}
    </details>}
    <details><summary>Зафиксировать голосовое заявление или задать проверяемый вопрос</summary>
      <p>Свободный текст поясняет формулировку. Истинность вычисляется только по полям конструктора и выдаётся адресно, если это предусмотрено способностью. Неизвестный вопрос Художника или сплетня без проверяемого утверждения сохраняют партию на паузе.</p>
      <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); const statement: GameStatement = { kind, playerId: String(data.get("player")), value: String(data.get("value")), not: data.get("not") === "on" }; const text = String(data.get("text") ?? ""); send(purpose === "voice_claim" ? { kind: "voice_claim", text, statements: [statement] } : purpose === "gossip" ? { kind: "gossip", text: text || "Формализованная сплетня", statements: [statement] } : { kind: "ability", role: purpose, text, statements: purpose === "artist" ? [statement] : [] }); }}>
        <label>Назначение<select value={purpose} onChange={(event) => setPurpose(event.target.value)} disabled={disabled}><option value="voice_claim">Моё заявление из внешнего голоса</option>{day && <><option value="artist">Вопрос Художника</option><option value="savant">Запрос двух утверждений Учёного</option><option value="gossip">Публичная сплетня</option></>}</select></label>
        {purpose !== "savant" && <><label>Игрок<PlayerSelect view={view} name="player" disabled={disabled} /></label><label>Проверяемый признак<select value={kind} onChange={(event) => setKind(event.target.value as GameStatement["kind"])} disabled={disabled}><option value="role">Настоящая роль</option><option value="alignment">Сторона</option><option value="alive">Фактически жив</option><option value="executed">Казнён сегодня</option></select></label>
          <label>Значение<select name="value" key={kind} disabled={disabled}>{kind === "role" ? playableRoles.map((r) => <option key={r.id} value={r.id}>{r.nameRu}</option>) : kind === "alignment" ? <><option value="good">Добро</option><option value="evil">Зло</option></> : <><option value="true">Да</option><option value="false">Нет</option></>}</select></label><label className="check"><input name="not" type="checkbox" disabled={disabled} />Неверно, что это утверждение истинно</label></>}
        <label>Заявление или пояснение<textarea name="text" maxLength={2000} required={purpose === "voice_claim"} disabled={disabled} /></label><button disabled={disabled || (!!view.winner && purpose !== "voice_claim")}>Сохранить формулировку</button>
      </form>
      <button disabled={disabled} onClick={() => send({ kind: "rule_query" })}>Показать общую трактовку без проверки секретов</button>
    </details>
    {day && !view.winner && <details><summary>Публичные и отложенные способности</summary>
      <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "reaction_choice", ability: "klutz", targets: [String(data.get("target"))] }); }}><label>Публичный выбор Олуха после смерти<PlayerSelect view={view} name="target" disabled={disabled} /></label><button disabled={disabled}>Сохранить выбор Олуха</button></form>
      <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "traveler_action", targetId: String(data.get("target") ?? ""), targets: ["first", "second"].map((key) => String(data.get(key) ?? "")).filter(Boolean), yes: data.get("yes") === "on" }); }}><p>Дневная способность вашего Странника: Матрона выбирает две цели; Стрелок и Мясник — одну основную цель; Судья отмечает решение о казни. Заявка не проверяет скрытые условия способности.</p><label>Основная цель<PlayerSelect view={view} name="target" disabled={disabled} optional /></label><label>Первая цель Матроны<PlayerSelect view={view} name="first" disabled={disabled} optional /></label><label>Вторая цель Матроны<PlayerSelect view={view} name="second" disabled={disabled} optional /></label><label className="check"><input type="checkbox" name="yes" disabled={disabled} />Подтвердить решение</label><button disabled={disabled}>Заявить дневную способность Странника</button></form>
    </details>}
    {view.pending && <button disabled={disabled} onClick={() => send({ kind: "cancel_pending" })}>Отозвать мою неразрешённую публичную заявку</button>}
    {arbitration.moderator && <details><summary>Безопасное предложение модератора</summary><p>Модератор не видит Гримуар и чужую переписку. Спорная поправка сохраняется до согласования. Голосование и применение поправок относятся к этапу 7.</p>
      <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "propose", ability: String(data.get("proposal")), text: String(data.get("text")) }); }}><label>Предложение<select name="proposal" disabled={disabled}><option value="review">Разбор публичного события</option><option value="rule_amendment">Предусмотренная поправка правила</option><option value="retry">Повторная обработка шага</option><option value="cancel">Отмена неразрешённой публичной заявки</option></select></label><label>Описание и причина без скрытых сведений<textarea name="text" required maxLength={2000} disabled={disabled} /></label><button disabled={disabled}>Опубликовать предложение</button></form>
      {room.travellerRequests.map((request) => <form key={request.user.id} onSubmit={(event) => { event.preventDefault(); send({ kind: "admit_traveler", playerId: request.user.id, role: String(new FormData(event.currentTarget).get("role")) }); }}><label>Публичная роль для {request.user.login}<select name="role" disabled={disabled}>{travelerRoles.map((r) => <option value={r.id} key={r.id}>{r.nameRu}</option>)}</select></label><p>Сторону случайно назначит сервер. Модератор не узнает её.</p><button disabled={disabled}>Принять Странника</button></form>)}
    </details>}
    {arbitration.proposals.length > 0 && <ol aria-label="Предложения об исправлениях">{arbitration.proposals.map((proposal, i) => <li key={i}>{proposal.text} · ожидает согласования</li>)}</ol>}
  </section>;
}
