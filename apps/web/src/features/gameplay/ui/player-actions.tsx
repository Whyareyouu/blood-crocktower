import { roleDescription } from "@/entities/role";
import type { GameView, RoomView } from "@/shared/api";
import { Button, Select, Text, Textarea } from "@/shared/ui";
import type { ChangeEvent, SubmitEvent } from "react";
import { useState } from "react";
import { values } from "../lib/helpers";
import { Change, Perform, Send } from "../model/types";
import { PlayerOptions } from "./player-options";
import { PublicAbilities } from "./public-abilities";
import { RoleOptions } from "./role-options";
export function PlayerActions({ day, view, disabled, send, night, room, action, onView, change }: {
    day: boolean;
    view: GameView;
    disabled: boolean;
    send: Send;
    night: boolean;
    room: RoomView;
    action: Perform;
    onView: (view: GameView | null) => void;
    change: Change;
}) {
    const [nightRole, setNightRole] = useState("fortuneteller");
    function handleNominate(e: SubmitEvent<HTMLFormElement>) { e.preventDefault(); send({ kind: "nominate", targetId: String(new FormData(e.currentTarget).get("target")) }); }
    function handleSlayer(e: SubmitEvent<HTMLFormElement>) { e.preventDefault(); send({ kind: "slayer", targetId: String(new FormData(e.currentTarget).get("target")) }); }
    function handleNightChoice(e: SubmitEvent<HTMLFormElement>) { e.preventDefault(); const data = new FormData(e.currentTarget); send({ kind: "night_choice", role: nightRole, targets: values(data, ["first", "second", "third"]), text: String(data.get("text") ?? "") }); }
    function handleNightRole(e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setNightRole(e.target.value); }
    function handleClaim(e: SubmitEvent<HTMLFormElement>) { e.preventDefault(); const form = e.currentTarget; const text = String(new FormData(form).get("text")); void action(async () => { onView(await change<GameView>(`/rooms/${room.room.id}/game/commands`, "POST", { kind: "claim", text })); form.reset(); }); }
    return (<div className="game-actions">
      {day && <PublicAbilities view={view} disabled={disabled} send={send}/>}
      {view.phase === "nominations" && <form onSubmit={handleNominate}><label>Кого номинировать<Select name="target" required disabled={disabled}><PlayerOptions view={view}/></Select></label><Button disabled={disabled}>Номинировать</Button></form>}
      {(["day", "nominations", "voting", "execution"].includes(view.phase)) && <details><summary>Публичное действие Истребителя</summary><Text className="field-help">Любой игрок может заявить это действие для блефа. Результат определяет сервер.</Text><form onSubmit={handleSlayer}><label>Цель выстрела<Select name="target" required disabled={disabled}><PlayerOptions view={view}/></Select></label><Button disabled={disabled || !!view.pending}>Заявить выстрел</Button></form></details>}
      {night && room.room.mode === "human_storyteller" && <details><summary>Отправить ночной выбор Рассказчику</summary><Text className="field-help">Выбор приватен. Возможность отправить его не подтверждает настоящую роль. Рассказчик разрешает действия в ночном порядке.</Text><form onSubmit={handleNightChoice}><label>Заявленная способность<Select value={nightRole} onChange={handleNightRole} disabled={disabled}><RoleOptions /></Select></label><Text>{roleDescription(nightRole)}</Text><label>Первая цель<Select name="first" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional/></Select></label><label>Вторая цель<Select name="second" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional/></Select></label><label>Третья цель<Select name="third" disabled={disabled} defaultValue=""><PlayerOptions view={view} optional/></Select></label><label>Пояснение выбора<Textarea name="text" rows={2} maxLength={2000} disabled={disabled}/></label><Button disabled={disabled}>Отправить ночной выбор</Button></form></details>}
      <form onSubmit={handleClaim}><label>Публичное заявление<Textarea name="text" required maxLength={2000} rows={2} disabled={disabled} placeholder="Ваше заявление о роли или действии"/></label><Button disabled={disabled}>Опубликовать заявление</Button></form>
    </div>);
}
