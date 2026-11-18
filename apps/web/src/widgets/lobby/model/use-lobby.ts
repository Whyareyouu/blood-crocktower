import type { Conversation, ConversationList, GameView, MessageList, RoomList, RoomView, ServerMessage, Session, TravellerRequestList } from "@/shared/api";
import { api, APIError, change } from "@/shared/api";
import { useCallback, useEffect, useRef, useState } from "react";
function mergeMessages(previous: MessageList | null, latest: MessageList): MessageList {
    if (!previous)
        return latest;
    const known = new Set(previous.messages.map((message) => message.id));
    return { messages: [...previous.messages, ...latest.messages.filter((message) => !known.has(message.id))], nextCursor: previous.nextCursor };
}
export function useLobby({ session, onExpired }: {
    session: Session;
    onExpired: () => void;
}) {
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
    const gameEpochRef = useRef(0);
    const locationRef = useRef({ roomId, conversationId });
    const sender = useRef<((type: string, payload: object) => void) | null>(null);
    const selectRoom = useCallback((id: string) => {
        if (id === locationRef.current.roomId)
            sender.current?.(id ? "room.subscribe" : "rooms.subscribe", id ? { roomId: id } : {});
        gameEpochRef.current++;
        setRoomId(id);
        setRoom(null);
        setGame(undefined);
        setConversationId("");
        setMessages(null);
        setPublicMessages(null);
        setConversations({ conversations: [] });
        setError("");
        window.history.replaceState(null, "", id ? `#${id}` : window.location.pathname);
        requestAnimationFrame(() => heading.current?.focus());
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        api<RoomList>("/users/me/rooms", { signal: controller.signal }).then((list) => {
            setMine(list.rooms.map((r) => r.id));
            const id = window.location.hash.slice(1);
            if (list.rooms.some((r) => r.id === id))
                selectRoom(id);
        }).catch((err) => { if (!controller.signal.aborted) {
            if (err instanceof APIError && err.status === 401)
                onExpired();
            else
                setError("Не удалось восстановить ваши комнаты. Повторите подключение.");
        } });
        api<TravellerRequestList>("/users/me/traveller-requests", { signal: controller.signal }).then((list) => setApplications(list.roomIds)).catch(() => { });
        return () => controller.abort();
    }, [session.user.id, onExpired, selectRoom, retry]);
    useEffect(() => {
        locationRef.current = { roomId, conversationId };
        if (roomId)
            sender.current?.("room.subscribe", { roomId });
        else
            sender.current?.("rooms.subscribe", {});
        if (conversationId)
            sender.current?.("conversation.subscribe", { conversationId });
    }, [roomId, conversationId]);
    useEffect(() => {
        if (!roomId)
            return;
        const controller = new AbortController();
        const epoch = gameEpochRef.current;
        api<GameView | null>(`/rooms/${roomId}/game`, { signal: controller.signal }).then((view) => {
            // Ответ первоначального GET не затирает более свежий снимок или команду.
            if (!controller.signal.aborted && epoch === gameEpochRef.current)
                setGame(view);
        }).catch((err) => {
            if (!controller.signal.aborted) {
                if (err instanceof APIError && err.status === 401)
                    onExpired();
                else
                    setError(err instanceof Error ? err.message : "Не удалось загрузить партию.");
            }
        });
        return () => controller.abort();
    }, [roomId, connectionEpoch, onExpired]);
    useEffect(() => {
        let stopped = false, attempts = 0, socket: WebSocket | null = null;
        let timer: ReturnType<typeof setTimeout>;
        let heartbeat: ReturnType<typeof setInterval>;
        const send = (type: string, payload: object) => {
            if (socket?.readyState === WebSocket.OPEN)
                socket.send(JSON.stringify({ version: 1, type, requestId: crypto.randomUUID(), payload }));
        };
        sender.current = send;
        function connect() {
            if (stopped)
                return;
            setConnection(attempts ? "Восстанавливаем соединение…" : "Подключаемся…");
            socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/v1/ws`, "blood.v1");
            let lastPong = Date.now();
            const revisions = new Map<string, bigint>();
            socket.onopen = () => {
                attempts = 0;
                setOnline(true);
                setConnection("Соединение установлено");
                setPublicMessages(null);
                setMessages(null);
                setConnectionEpoch((value) => value + 1);
                send("rooms.subscribe", {});
                const current = locationRef.current;
                if (current.roomId)
                    send("room.subscribe", { roomId: current.roomId });
                if (current.conversationId)
                    send("conversation.subscribe", { conversationId: current.conversationId });
                heartbeat = setInterval(() => {
                    if (Date.now() - lastPong > 60000)
                        socket?.close();
                    else
                        send("ping", {});
                }, 25000);
            };
            socket.onmessage = (event) => {
                if (stopped)
                    return;
                let message: ServerMessage;
                try {
                    message = JSON.parse(event.data);
                }
                catch {
                    socket?.close();
                    return;
                }
                if (message.type === "pong") {
                    lastPong = Date.now();
                    return;
                }
                if (message.type === "error") {
                    if (!message.requestId && message.payload.code === "forbidden")
                        selectRoom("");
                    setError(message.payload.message);
                    return;
                }
                if (!("viewRevision" in message.payload))
                    return;
                const key = message.type + ("roomId" in message.payload ? message.payload.roomId : "conversationId" in message.payload ? message.payload.conversationId : "");
                const revision = BigInt(message.payload.viewRevision);
                if ((revisions.get(key) ?? BigInt(-1)) >= revision)
                    return;
                revisions.set(key, revision);
                const current = locationRef.current;
                switch (message.type) {
                    case "rooms.snapshot":
                        setRooms(message.payload.view);
                        void api<RoomList>("/users/me/rooms").then((list) => setMine(list.rooms.map((r) => r.id))).catch(() => { });
                        break;
                    case "room.snapshot":
                        if (message.payload.roomId === current.roomId)
                            setRoom(message.payload.view);
                        break;
                    case "game.snapshot":
                        if (message.payload.roomId === current.roomId) {
                            gameEpochRef.current++;
                            setGame(message.payload.view);
                        }
                        break;
                    case "room.messages.snapshot":
                        if (message.payload.roomId === current.roomId)
                            setPublicMessages((previous) => mergeMessages(previous, message.payload.view));
                        break;
                    case "room.conversations.snapshot":
                        if (message.payload.roomId === current.roomId)
                            setConversations(message.payload.view);
                        break;
                    case "conversation.snapshot":
                        if (message.payload.conversationId === current.conversationId)
                            setMessages((previous) => mergeMessages(previous, message.payload.view));
                        break;
                }
            };
            socket.onclose = (event) => {
                clearInterval(heartbeat);
                setOnline(false);
                if (stopped)
                    return;
                if (event.code === 4401) {
                    onExpired();
                    return;
                }
                setConnection("Связь потеряна. Восстанавливаем соединение…");
                timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(attempts++, 5)) * (0.8 + Math.random() * 0.4));
            };
            socket.onerror = () => socket?.close();
        }
        connect();
        return () => { stopped = true; sender.current = null; clearTimeout(timer); clearInterval(heartbeat); socket?.close(); };
    }, [session.user.id, onExpired, selectRoom, retry]);
    async function action(task: () => Promise<void>) {
        setBusy(true);
        setError("");
        try {
            await task();
        }
        catch (err) {
            if (err instanceof APIError && err.status === 401)
                onExpired();
            else
                setError(err instanceof Error ? err.message : "Ошибка соединения. Повторите действие.");
        }
        finally {
            setBusy(false);
        }
    }
    async function join(id: string) {
        await action(async () => {
            await change(`/rooms/${id}/members/me`);
            setMine((list) => [...new Set([...list, id])]);
            selectRoom(id);
        });
    }
    async function create(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        await action(async () => {
            const view = await change<RoomView>("/rooms", "POST", { name: data.get("name"), script: data.get("script"), mode: data.get("mode"), capacity: Number(data.get("capacity")) });
            setMine((list) => [...list, view.room.id]);
            selectRoom(view.room.id);
            form.reset();
        });
    }
    async function privateChat(userId: string) {
        await action(async () => {
            const c = await change<Conversation>(`/rooms/${roomId}/conversations`, "POST", { participantId: userId });
            setConversations((list) => ({ conversations: [...list.conversations.filter((item) => item.id !== c.id), c] }));
            if (c.id !== conversationId)
                setMessages(null);
            setConversationId(c.id);
        });
    }
    const me = room?.participants.find((p) => p.user.id === session.user.id);
    const manager = room?.room.creator.id === session.user.id;
    const waiting = room?.room.state === "waiting";
    const blocked = busy || !online;
    const filtered = rooms?.rooms.filter((r) => (!script || r.script === script) && (!mode || r.mode === mode) && (!state || r.state === state) && (!available || r.joinable) && (!onlyMine || mine.includes(r.id)) && r.name.toLocaleLowerCase("ru").includes(search.toLocaleLowerCase("ru")));
    function handleReconnect() { return setRetry((v) => v + 1); }
    return { connection, online, handleReconnect, error, search, setSearch, script, setScript, mode, setMode, state, setState, available, setAvailable, onlyMine, setOnlyMine, rooms, filtered, mine, blocked, selectRoom, join, action, applications, change, setApplications, create, roomId, room, heading, waiting, manager, privateChat, me, setMine, game, locationRef, gameEpochRef, setGame, conversationId, setConversationId, conversations, setMessages, connectionEpoch, messages, publicMessages };
}
