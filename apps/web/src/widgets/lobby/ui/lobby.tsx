"use client";
import type { Session } from "@/shared/api";
import { Button, Text } from "@/shared/ui";
import { useLobby } from "../model/use-lobby";
import { ActiveRoom } from "./active-room";
import { RoomBrowser } from "./room-browser";
export default function Lobby({ session, onExpired }: {
    session: Session;
    onExpired: () => void;
}) {
    const { connection, online, handleReconnect, error, search, setSearch, script, setScript, mode, setMode, state, setState, available, setAvailable, onlyMine, setOnlyMine, rooms, filtered, mine, blocked, selectRoom, join, action, applications, change, setApplications, create, roomId, room, heading, waiting, manager, privateChat, me, setMine, game, locationRef, gameEpochRef, setGame, conversationId, setConversationId, conversations, setMessages, connectionEpoch, messages, publicMessages } = useLobby({ session, onExpired });
    return <div className="lobby">
    <div className="connection"><Text role="status">{connection}</Text>{!online && <Button onClick={handleReconnect}>Повторить подключение</Button>}</div>
    {error && <Text role="alert" className="error">{error}</Text>}
    <RoomBrowser search={search} setSearch={setSearch} script={script} setScript={setScript} mode={mode} setMode={setMode} state={state} setState={setState} available={available} setAvailable={setAvailable} onlyMine={onlyMine} setOnlyMine={setOnlyMine} rooms={rooms} filtered={filtered} mine={mine} blocked={blocked} selectRoom={selectRoom} join={join} action={action} applications={applications} change={change} setApplications={setApplications} create={create}/>
    {roomId && <ActiveRoom room={room} heading={heading} selectRoom={selectRoom} waiting={waiting} session={session} manager={manager} blocked={blocked} action={action} change={change} roomId={roomId} privateChat={privateChat} me={me} setMine={setMine} game={game} locationRef={locationRef} gameEpochRef={gameEpochRef} setGame={setGame} conversationId={conversationId} setConversationId={setConversationId} conversations={conversations} setMessages={setMessages} connectionEpoch={connectionEpoch} messages={messages} publicMessages={publicMessages}/>}
  </div>;
}
