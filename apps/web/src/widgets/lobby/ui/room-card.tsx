import type { RoomSummary } from "@/shared/api";
import { Button, Heading3, Text } from "@/shared/ui";
import type { Dispatch, SetStateAction } from "react";
import { modes, scripts, states } from "../lib/constants";
export function RoomCard({ r, mine, blocked, selectRoom, join, action, applications, change, setApplications }: {
    r: RoomSummary;
    mine: string[];
    blocked: boolean;
    selectRoom: (id: string) => void;
    join: (id: string) => Promise<void>;
    action: (task: () => Promise<void>) => Promise<void>;
    applications: string[];
    change: <T>(path: string, method?: string, body?: object | undefined) => Promise<T>;
    setApplications: Dispatch<SetStateAction<string[]>>;
}) {
    function handleOpenRoom() { return selectRoom(r.id); }
    function handleJoinRoom() { return void join(r.id); }
    function handleTravellerApplication() {
        return void action(async () => {
            const cancel = applications.includes(r.id);
            await change(`/rooms/${r.id}/traveller-requests/me`, cancel ? "DELETE" : "PUT");
            setApplications((list) => cancel ? list.filter((id) => id !== r.id) : [...list, r.id]);
        });
    }
    return (<li className="room-card">
        <Heading3>{r.name}</Heading3><Text>{scripts[r.script]}<br />{modes[r.mode]}</Text>
        <Text>Создатель: {r.creator.login}<br />Игроки: {r.playerCount} / {r.capacity} · {states[r.state]}</Text>
        {mine.includes(r.id) ? <Button disabled={blocked} onClick={handleOpenRoom}>Открыть комнату</Button> : r.state === "waiting" ? <><Text>{r.joinable ? "Вход открыт" : "Свободных мест нет"}</Text><Button disabled={blocked || !r.joinable} onClick={handleJoinRoom}>Присоединиться</Button></> : <Button disabled={blocked} onClick={handleTravellerApplication}>{applications.includes(r.id) ? "Отменить заявку Странником" : "Подать заявку Странником"}</Button>}
      </li>);
}
