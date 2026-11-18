import { GamePanel } from "@/features/gameplay";
import type { ConversationList, GameView, MessageList, Participant, RoomView, Session } from "@/shared/api";
import { Button, Heading2, Heading3, Text } from "@/shared/ui";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { modes, scripts, states } from "../lib/constants";
import { Chat } from "./chat";
import { ConversationTab } from "./conversation-tab";
import { ParticipantRow } from "./participant-row";
export function ActiveRoom({ room, heading, selectRoom, waiting, session, manager, blocked, action, change, roomId, privateChat, me, setMine, game, locationRef, gameEpochRef, setGame, conversationId, setConversationId, conversations, setMessages, connectionEpoch, messages, publicMessages }: {
    room: RoomView | null;
    heading: RefObject<HTMLHeadingElement | null>;
    selectRoom: (id: string) => void;
    waiting: boolean;
    session: Session;
    manager: boolean;
    blocked: boolean;
    action: (task: () => Promise<void>) => Promise<void>;
    change: <T>(path: string, method?: string, body?: object | undefined) => Promise<T>;
    roomId: string;
    privateChat: (userId: string) => Promise<void>;
    me: Participant | undefined;
    setMine: Dispatch<SetStateAction<string[]>>;
    game: GameView | null | undefined;
    locationRef: RefObject<{
        roomId: string;
        conversationId: string;
    }>;
    gameEpochRef: RefObject<number>;
    setGame: Dispatch<SetStateAction<GameView | null | undefined>>;
    conversationId: string;
    setConversationId: Dispatch<SetStateAction<string>>;
    conversations: ConversationList;
    setMessages: Dispatch<SetStateAction<MessageList | null>>;
    connectionEpoch: number;
    messages: MessageList | null;
    publicMessages: MessageList | null;
}) {
    function handleBackToRooms() { return selectRoom(""); }
    function handleToggleReady() { if (!me)
        return; return void action(async () => { await change(`/rooms/${roomId}/ready`, "PUT", { ready: !me.ready }); }); }
    function handleLeaveRoom() { return void action(async () => { await change(`/rooms/${roomId}/members/me`, "DELETE"); setMine((list) => list.filter((id) => id !== roomId)); selectRoom(""); }); }
    function handleGameView(view: GameView | null) { if (locationRef.current.roomId === roomId) {
        gameEpochRef.current++;
        setGame(view);
    } }
    function handlePublicChat() { return setConversationId(""); }
    return (<section aria-labelledby="room-title" aria-busy={!room}>
      <div className="toolbar"><Heading2 id="room-title" ref={heading} tabIndex={-1}>{room?.room.name ?? "Загружаем комнату…"}</Heading2><Button onClick={handleBackToRooms}>К списку комнат</Button></div>
      {room && <>
        <Text>{scripts[room.room.script]} · {modes[room.room.mode]} · {states[room.room.state]}</Text>
        <Heading3>Участники{waiting ? " и рассадка ожидания" : " комнаты"}</Heading3>
        <Text className="field-help">{waiting ? "Изменение состава, мест или Рассказчика сбрасывает готовность. При начале партии сервер назначит случайные места." : "Игровые места сохраняются при отключении. Личные беседы доступны во время партии."}</Text>
        <ul className="participants">{room.participants.map((p) => <ParticipantRow key={p.user.id} p={p} session={session} room={room} waiting={waiting} manager={manager} blocked={blocked} action={action} change={change} roomId={roomId} privateChat={privateChat}/>)}</ul>
        <div className="toolbar">
          {waiting && me && room.storytellerId !== me.user.id && <Button disabled={blocked || me.seat === undefined} onClick={handleToggleReady}>{me.ready ? "Снять готовность" : "Я готов"}</Button>}
          {waiting && <Button disabled={blocked} onClick={handleLeaveRoom}>{manager ? "Закрыть комнату и выйти" : "Покинуть комнату"}</Button>}
        </div>
        <GamePanel key={roomId} room={room} userId={session.user.id} view={game} disabled={blocked} action={action} change={change} onView={handleGameView}/>

        {game?.players.some((player) => player.travelerRole === "matron" && player.alive) && <Text className="field-help">Матрона ограничивает новые приватные разговоры ближайшими соседями по кругу. Ранее полученная история остаётся доступна; с Рассказчиком можно беседовать отдельно.</Text>}
        <div className="chat-tabs" role="group" aria-label="Выбор беседы"><Button aria-pressed={!conversationId} onClick={handlePublicChat}>Общий чат</Button>{conversations.conversations.map((c) => <ConversationTab key={c.id} c={c} conversationId={conversationId} setMessages={setMessages} setConversationId={setConversationId} session={session}/>)}</div>
        <Chat key={`${roomId}:${conversationId}:${connectionEpoch}`} title={conversationId ? "Приватная беседа" : "Общий чат"} list={conversationId ? messages : publicMessages} disabled={blocked} path={conversationId ? `/conversations/${conversationId}/messages` : `/rooms/${roomId}/messages`} action={action} change={change}/>
      </>}
    </section>);
}
