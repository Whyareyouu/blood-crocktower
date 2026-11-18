"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, APIError } from "../lib/api";
import type { Conversation, ConversationList, CSRFToken, GameView, Message, MessageList, Mode, RoomList, RoomState, RoomView, Script, ServerMessage, Session, TravellerRequestList } from "../lib/contracts/generated";
import GamePanel from "./game";

const scripts: Record<Script, string> = { trouble_brewing: "Тучи сгущаются", bad_moon_rising: "Восход кровавой луны", sects_and_violets: "Секты и Вистерии" };
const modes: Record<Mode, string> = { human_storyteller: "Человек-Рассказчик", program_storyteller: "Программный Рассказчик" };
const states: Record<RoomState, string> = { waiting: "Ожидание", running: "Идёт партия", paused: "Пауза", finished: "Завершена" };

// Сохраняем уже прочитанные сообщения при сдвиге последней страницы.
// После переподключения поток начинается заново, чтобы пагинация покрыла пропуск.
function mergeMessages(previous: MessageList | null, latest: MessageList): MessageList {
  if (!previous) return latest;
  const known = new Set(previous.messages.map((message) => message.id));
  return { messages: [...previous.messages, ...latest.messages.filter((message) => !known.has(message.id))], nextCursor: previous.nextCursor };
}

export default function Lobby({ session, onExpired }: { session: Session; onExpired: () => void }) {
  const [rooms, setRooms] = useState<RoomList | null>(null);
  const [mine, setMine] = useState<string[]>([]);
  const [applications, setApplications] = useState<string[]>([]);
  const [roomId, setRoomId] = useState("");
  const [room, setRoom] = useState<RoomView | null>(null);
  const [game, setGame] = useState<GameView | null | undefined>();
  const [conversations, setConversations] = useState<ConversationList>({ conversations: [] });
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState<MessageList | null>(null);
  const [publicMessages, setPublicMessages] = useState<MessageList | null>(null);
  const [connection, setConnection] = useState("Подключаемся…");
  const [online, setOnline] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [script, setScript] = useState("");
  const [mode, setMode] = useState("");
  const [state, setState] = useState("");
  const [available, setAvailable] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [retry, setRetry] = useState(0);
  const [connectionEpoch, setConnectionEpoch] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const gameEpoch = useRef(0);
  const locationRef = useRef({ roomId, conversationId });
  const sender = useRef<((type: string, payload: object) => void) | null>(null);

  const selectRoom = useCallback((id: string) => {
    if (id === locationRef.current.roomId) sender.current?.(id ? "room.subscribe" : "rooms.subscribe", id ? { roomId: id } : {});
    gameEpoch.current++;
    setRoomId(id); setRoom(null); setGame(undefined); setConversationId(""); setMessages(null); setPublicMessages(null);
    setConversations({ conversations: [] }); setError("");
    window.history.replaceState(null, "", id ? `#${id}` : window.location.pathname);
    requestAnimationFrame(() => heading.current?.focus());
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api<RoomList>("/users/me/rooms", { signal: controller.signal }).then((list) => {
      setMine(list.rooms.map((r) => r.id));
      const id = window.location.hash.slice(1);
      if (list.rooms.some((r) => r.id === id)) selectRoom(id);
    }).catch((err) => { if (!controller.signal.aborted) { if (err instanceof APIError && err.status === 401) onExpired(); else setError("Не удалось восстановить ваши комнаты. Повторите подключение."); } });
    api<TravellerRequestList>("/users/me/traveller-requests", { signal: controller.signal }).then((list) => setApplications(list.roomIds)).catch(() => {});
    return () => controller.abort();
  }, [session.user.id, onExpired, selectRoom, retry]);

  useEffect(() => {
    locationRef.current = { roomId, conversationId };
    if (roomId) sender.current?.("room.subscribe", { roomId });
    else sender.current?.("rooms.subscribe", {});
    if (conversationId) sender.current?.("conversation.subscribe", { conversationId });
  }, [roomId, conversationId]);

  useEffect(() => {
    if (!roomId) return;
    const controller = new AbortController();
    const epoch = gameEpoch.current;
    api<GameView | null>(`/rooms/${roomId}/game`, { signal: controller.signal }).then((view) => {
      // Ответ первоначального GET не затирает более свежий снимок или команду.
      if (!controller.signal.aborted && epoch === gameEpoch.current) setGame(view);
    }).catch((err) => {
      if (!controller.signal.aborted) {
        if (err instanceof APIError && err.status === 401) onExpired();
        else setError(err instanceof Error ? err.message : "Не удалось загрузить партию.");
      }
    });
    return () => controller.abort();
  }, [roomId, connectionEpoch, onExpired]);

  useEffect(() => {
    let stopped = false, attempts = 0, socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let heartbeat: ReturnType<typeof setInterval>;
    const send = (type: string, payload: object) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ version: 1, type, requestId: crypto.randomUUID(), payload }));
    };
    sender.current = send;
    function connect() {
      if (stopped) return;
      setConnection(attempts ? "Восстанавливаем соединение…" : "Подключаемся…");
      socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/v1/ws`, "blood.v1");
      let lastPong = Date.now();
      const revisions = new Map<string, bigint>();
      socket.onopen = () => {
        attempts = 0; setOnline(true); setConnection("Соединение установлено");
        setPublicMessages(null); setMessages(null); setConnectionEpoch((value) => value + 1);
        send("rooms.subscribe", {});
        const current = locationRef.current;
        if (current.roomId) send("room.subscribe", { roomId: current.roomId });
        if (current.conversationId) send("conversation.subscribe", { conversationId: current.conversationId });
        heartbeat = setInterval(() => {
          if (Date.now() - lastPong > 60000) socket?.close();
          else send("ping", {});
        }, 25000);
      };
      socket.onmessage = (event) => {
        if (stopped) return;
        let message: ServerMessage;
        try { message = JSON.parse(event.data); } catch { socket?.close(); return; }
        if (message.type === "pong") { lastPong = Date.now(); return; }
        if (message.type === "error") {
          if (!message.requestId && message.payload.code === "forbidden") selectRoom("");
          setError(message.payload.message);
          return;
        }
        if (!("viewRevision" in message.payload)) return;
        const key = message.type + ("roomId" in message.payload ? message.payload.roomId : "conversationId" in message.payload ? message.payload.conversationId : "");
        const revision = BigInt(message.payload.viewRevision);
        if ((revisions.get(key) ?? BigInt(-1)) >= revision) return;
        revisions.set(key, revision);
        const current = locationRef.current;
        switch (message.type) {
          case "rooms.snapshot":
            setRooms(message.payload.view);
            void api<RoomList>("/users/me/rooms").then((list) => setMine(list.rooms.map((r) => r.id))).catch(() => {});
            break;
          case "room.snapshot": if (message.payload.roomId === current.roomId) setRoom(message.payload.view); break;
          case "game.snapshot": if (message.payload.roomId === current.roomId) { gameEpoch.current++; setGame(message.payload.view); } break;
          case "room.messages.snapshot": if (message.payload.roomId === current.roomId) setPublicMessages((previous) => mergeMessages(previous, message.payload.view)); break;
          case "room.conversations.snapshot": if (message.payload.roomId === current.roomId) setConversations(message.payload.view); break;
          case "conversation.snapshot": if (message.payload.conversationId === current.conversationId) setMessages((previous) => mergeMessages(previous, message.payload.view)); break;
        }
      };
      socket.onclose = (event) => {
        clearInterval(heartbeat); setOnline(false);
        if (stopped) return;
        if (event.code === 4401) { onExpired(); return; }
        setConnection("Связь потеряна. Восстанавливаем соединение…");
        timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(attempts++, 5)) * (0.8 + Math.random() * 0.4));
      };
      socket.onerror = () => socket?.close();
    }
    connect();
    return () => { stopped = true; sender.current = null; clearTimeout(timer); clearInterval(heartbeat); socket?.close(); };
  }, [session.user.id, onExpired, selectRoom, retry]);

  async function change<T>(path: string, method = "PUT", body?: object): Promise<T> {
    // Учитывает замену cookie при входе в соседней вкладке.
    const csrf = await api<CSRFToken>("/auth/csrf");
    return api<T>(path, { method, headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf.csrfToken, "Idempotency-Key": crypto.randomUUID() }, body: body === undefined ? undefined : JSON.stringify(body) });
  }
  async function action(task: () => Promise<void>) {
    setBusy(true); setError("");
    try { await task(); } catch (err) {
      if (err instanceof APIError && err.status === 401) onExpired();
      else setError(err instanceof Error ? err.message : "Ошибка соединения. Повторите действие.");
    } finally { setBusy(false); }
  }
  async function join(id: string) {
    await action(async () => {
      await change(`/rooms/${id}/members/me`); setMine((list) => [...new Set([...list, id])]); selectRoom(id);
    });
  }
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    await action(async () => {
      const view = await change<RoomView>("/rooms", "POST", { name: data.get("name"), script: data.get("script"), mode: data.get("mode"), capacity: Number(data.get("capacity")) });
      setMine((list) => [...list, view.room.id]); selectRoom(view.room.id); form.reset();
    });
  }
  async function privateChat(userId: string) {
    await action(async () => {
      const c = await change<Conversation>(`/rooms/${roomId}/conversations`, "POST", { participantId: userId });
      setConversations((list) => ({ conversations: [...list.conversations.filter((item) => item.id !== c.id), c] }));
      if (c.id !== conversationId) setMessages(null);
      setConversationId(c.id);
    });
  }
  const me = room?.participants.find((p) => p.user.id === session.user.id);
  const manager = room?.room.creator.id === session.user.id;
  const waiting = room?.room.state === "waiting";
  const blocked = busy || !online;
  const filtered = rooms?.rooms.filter((r) => (!script || r.script === script) && (!mode || r.mode === mode) && (!state || r.state === state) && (!available || r.joinable) && (!onlyMine || mine.includes(r.id)) && r.name.toLocaleLowerCase("ru").includes(search.toLocaleLowerCase("ru")));

  return <div className="lobby">
    <div className="connection"><p role="status">{connection}</p>{!online && <button onClick={() => setRetry((v) => v + 1)}>Повторить подключение</button>}</div>
    {error && <p role="alert" className="error">{error}</p>}
    <section aria-labelledby="rooms-title">
      <h2 id="rooms-title">Комнаты</h2>
      <div className="filters">
        <label>Поиск<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Название комнаты" maxLength={80} /></label>
        <label>Сценарий<select value={script} onChange={(e) => setScript(e.target.value)}><option value="">Все сценарии</option>{Object.entries(scripts).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Ведение<select value={mode} onChange={(e) => setMode(e.target.value)}><option value="">Любое</option>{Object.entries(modes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Состояние<select value={state} onChange={(e) => setState(e.target.value)}><option value="">Все действующие</option>{Object.entries(states).filter(([id]) => id !== "finished").map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </div>
      <div className="toolbar"><label className="check"><input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />Есть места</label><label className="check"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />Мои комнаты</label></div>
      {rooms === null ? <p role="status">Загружаем комнаты…</p> : filtered?.length === 0 ? <p>Комнат не найдено. Измените фильтры или создайте свою.</p> : <ul className="room-grid">{filtered?.map((r) => <li key={r.id} className="room-card">
        <h3>{r.name}</h3><p>{scripts[r.script]}<br />{modes[r.mode]}</p>
        <p>Создатель: {r.creator.login}<br />Игроки: {r.playerCount} / {r.capacity} · {states[r.state]}</p>
        {mine.includes(r.id) ? <button disabled={blocked} onClick={() => selectRoom(r.id)}>Открыть комнату</button> : r.state === "waiting" ? <><p>{r.joinable ? "Вход открыт" : "Свободных мест нет"}</p><button disabled={blocked || !r.joinable} onClick={() => void join(r.id)}>Присоединиться</button></> : <button disabled={blocked} onClick={() => void action(async () => {
          const cancel = applications.includes(r.id); await change(`/rooms/${r.id}/traveller-requests/me`, cancel ? "DELETE" : "PUT");
          setApplications((list) => cancel ? list.filter((id) => id !== r.id) : [...list, r.id]);
        })}>{applications.includes(r.id) ? "Отменить заявку Странником" : "Подать заявку Странником"}</button>}
      </li>)}</ul>}
      <details className="create-room"><summary>Создать публичную комнату</summary><form onSubmit={create}>
        <label>Название<input name="name" required maxLength={80} /></label>
        <label>Сценарий<select name="script">{Object.entries(scripts).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Ведение<select name="mode">{Object.entries(modes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Мест для игроков<input type="number" name="capacity" required min={5} max={20} defaultValue={15} /></label>
        <p className="field-help">Без пароля. Человек-Рассказчик не занимает место игрока. В программном режиме создатель получает обычную роль и управляет темпом партии без доступа к чужим секретам. Неоднозначные вопросы сохраняют партию на паузе.</p>
        <button disabled={blocked}>Создать комнату</button>
      </form></details>
    </section>
    {roomId && <section aria-labelledby="room-title" aria-busy={!room}>
      <div className="toolbar"><h2 id="room-title" ref={heading} tabIndex={-1}>{room?.room.name ?? "Загружаем комнату…"}</h2><button onClick={() => selectRoom("")}>К списку комнат</button></div>
      {room && <>
        <p>{scripts[room.room.script]} · {modes[room.room.mode]} · {states[room.room.state]}</p>
        <h3>Участники{waiting ? " и рассадка ожидания" : " комнаты"}</h3>
        <p className="field-help">{waiting ? "Изменение состава, мест или Рассказчика сбрасывает готовность. При начале партии сервер назначит случайные места." : "Игровые места сохраняются при отключении. Личные беседы доступны во время партии."}</p>
        <ul className="participants">{room.participants.map((p) => <li key={p.user.id}>
          <div><strong>{p.user.login}</strong>{p.user.id === session.user.id && " · вы"}<span className="participant-status">{room.storytellerId === p.user.id ? "Рассказчик" : p.seat === undefined ? "Место не выбрано" : `Место ${p.seat + 1}`} · {p.connected ? "на связи" : "не в сети"} · {p.ready ? "готов" : "не готов"}</span></div>
          <div className="toolbar">
            {waiting && room.storytellerId !== p.user.id && (manager || p.user.id === session.user.id) && <label className="seat-label">Место для {p.user.login}<select aria-label={`Место для ${p.user.login}`} value={p.seat ?? ""} disabled={blocked} onChange={(e) => void action(async () => { await change(`/rooms/${roomId}/members/${p.user.id}/seat`, "PUT", { seat: Number(e.target.value) }); })}><option value="" disabled>Выберите место</option>{Array.from({ length: room.room.capacity }, (_, i) => <option key={i} value={i} disabled={room.participants.some((other) => other.seat === i && other.user.id !== p.user.id)}>{i + 1}</option>)}</select></label>}
            {p.user.id !== session.user.id && <button disabled={blocked} onClick={() => void privateChat(p.user.id)}>Личная беседа</button>}
            {manager && waiting && p.user.id !== session.user.id && <button disabled={blocked} onClick={() => void action(async () => { await change(`/rooms/${roomId}/members/${p.user.id}`, "DELETE"); })}>Исключить {p.user.login}</button>}
            {manager && waiting && room.room.mode === "human_storyteller" && room.storytellerId !== p.user.id && <button disabled={blocked} onClick={() => void action(async () => { await change(`/rooms/${roomId}/storyteller`, "PUT", { participantId: p.user.id }); })}>Назначить Рассказчиком</button>}
          </div>
        </li>)}</ul>
        <div className="toolbar">
          {waiting && me && room.storytellerId !== me.user.id && <button disabled={blocked || me.seat === undefined} onClick={() => void action(async () => { await change(`/rooms/${roomId}/ready`, "PUT", { ready: !me.ready }); })}>{me.ready ? "Снять готовность" : "Я готов"}</button>}
          {waiting && <button disabled={blocked} onClick={() => void action(async () => { await change(`/rooms/${roomId}/members/me`, "DELETE"); setMine((list) => list.filter((id) => id !== roomId)); selectRoom(""); })}>{manager ? "Закрыть комнату и выйти" : "Покинуть комнату"}</button>}
        </div>
        <GamePanel key={roomId} room={room} userId={session.user.id} view={game} disabled={blocked} action={action} change={change} onView={(view) => { if (locationRef.current.roomId === roomId) { gameEpoch.current++; setGame(view); } }} />

        {game?.players.some((player) => player.travelerRole === "matron" && player.alive) && <p className="field-help">Матрона ограничивает новые приватные разговоры ближайшими соседями по кругу. Ранее полученная история остаётся доступна; с Рассказчиком можно беседовать отдельно.</p>}
        <div className="chat-tabs" role="group" aria-label="Выбор беседы"><button aria-pressed={!conversationId} onClick={() => setConversationId("")}>Общий чат</button>{conversations.conversations.map((c) => <button key={c.id} aria-pressed={conversationId === c.id} onClick={() => { if (c.id !== conversationId) setMessages(null); setConversationId(c.id); }}>С {c.members.filter((u) => u.id !== session.user.id).map((u) => u.login).join(", ")}</button>)}</div>
        <Chat key={`${roomId}:${conversationId}:${connectionEpoch}`} title={conversationId ? "Приватная беседа" : "Общий чат"} list={conversationId ? messages : publicMessages} disabled={blocked} path={conversationId ? `/conversations/${conversationId}/messages` : `/rooms/${roomId}/messages`} action={action} change={change} />
      </>}
    </section>}
  </div>;
}

function Chat({ title, list, disabled, path, action, change }: {
  title: string; list: MessageList | null; disabled: boolean; path: string;
  action: (task: () => Promise<void>) => Promise<void>;
  change: <T>(path: string, method?: string, body?: object) => Promise<T>;
}) {
  const [text, setText] = useState("");
  const [history, setHistory] = useState<Message[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [loadedHistory, setLoadedHistory] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const cursorValue = loadedHistory ? cursor : list?.nextCursor;
  const displayed = [...history, ...(list?.messages ?? [])].filter((message, i, all) => all.findIndex((other) => other.id === message.id) === i);
  const lastMessageId = list?.messages.at(-1)?.id;
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lastMessageId]);
  return <div className="chat">
    <h3>{title}</h3>
    {cursorValue && <button disabled={disabled} onClick={() => void action(async () => {
      const older = await api<MessageList>(`${path}?cursor=${encodeURIComponent(cursorValue)}`);
      setHistory((items) => [...older.messages, ...items]); setCursor(older.nextCursor); setLoadedHistory(true);
    })}>Загрузить более ранние сообщения</button>}
    {list === null ? <p role="status">Загружаем сообщения…</p> : <div className="messages" role="log" aria-label={title} aria-live="polite" aria-relevant="additions">
      {displayed.length === 0 && <p>Сообщений пока нет.</p>}
      {displayed.map((m) => <article key={m.id}><p className="message-meta"><strong>{m.sender.login}</strong> · <time dateTime={m.sentAt}>{new Date(m.sentAt).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })}</time></p><p className="message-text">{m.text}</p></article>)}<div ref={end} />
    </div>}
    <form onSubmit={(event) => { event.preventDefault(); if (!text.trim()) return; void action(async () => { await change(path, "POST", { text }); setText(""); }); }}>
      <label>Сообщение<textarea value={text} onChange={(e) => setText(e.target.value)} required maxLength={2000} rows={3} disabled={disabled} /></label>
      <button disabled={disabled || !text.trim()}>Отправить</button>
    </form>
  </div>;
}
