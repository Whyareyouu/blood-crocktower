import type { Participant, RoomView, Session } from "@/shared/api";
import { Button, Select } from "@/shared/ui";
import type { ChangeEvent } from "react";
export function ParticipantRow({ p, session, room, waiting, manager, blocked, action, change, roomId, privateChat }: {
    p: Participant;
    session: Session;
    room: RoomView;
    waiting: boolean;
    manager: boolean;
    blocked: boolean;
    action: (task: () => Promise<void>) => Promise<void>;
    change: <T>(path: string, method?: string, body?: object | undefined) => Promise<T>;
    roomId: string;
    privateChat: (userId: string) => Promise<void>;
}) {
    function handleSeatChange(e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return void action(async () => { await change(`/rooms/${roomId}/members/${p.user.id}/seat`, "PUT", { seat: Number(e.target.value) }); }); }
    function handlePrivateChat() { return void privateChat(p.user.id); }
    function handleRemoveParticipant() { return void action(async () => { await change(`/rooms/${roomId}/members/${p.user.id}`, "DELETE"); }); }
    function handleAssignStoryteller() { return void action(async () => { await change(`/rooms/${roomId}/storyteller`, "PUT", { participantId: p.user.id }); }); }
    return (<li>
          <div><strong>{p.user.login}</strong>{p.user.id === session.user.id && " · вы"}<span className="participant-status">{room.storytellerId === p.user.id ? "Рассказчик" : p.seat === undefined ? "Место не выбрано" : `Место ${p.seat + 1}`} · {p.connected ? "на связи" : "не в сети"} · {p.ready ? "готов" : "не готов"}</span></div>
          <div className="toolbar">
            {waiting && room.storytellerId !== p.user.id && (manager || p.user.id === session.user.id) && <label className="seat-label">Место для {p.user.login}<Select aria-label={`Место для ${p.user.login}`} value={p.seat ?? ""} disabled={blocked} onChange={handleSeatChange}><option value="" disabled>Выберите место</option>{Array.from({ length: room.room.capacity }, (_, i) => <option key={i} value={i} disabled={room.participants.some((other) => other.seat === i && other.user.id !== p.user.id)}>{i + 1}</option>)}</Select></label>}
            {p.user.id !== session.user.id && <Button disabled={blocked} onClick={handlePrivateChat}>Личная беседа</Button>}
            {manager && waiting && p.user.id !== session.user.id && <Button disabled={blocked} onClick={handleRemoveParticipant}>Исключить {p.user.login}</Button>}
            {manager && waiting && room.room.mode === "human_storyteller" && room.storytellerId !== p.user.id && <Button disabled={blocked} onClick={handleAssignStoryteller}>Назначить Рассказчиком</Button>}
          </div>
        </li>);
}
