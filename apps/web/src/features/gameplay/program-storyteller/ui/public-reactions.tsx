import type { GameView } from "@/shared/api";
import { Button, Input, Text } from "@/shared/ui";
import type { SubmitEvent } from "react";
import { Send } from "../model/types";
import { PlayerSelect } from "./player-select";
export function PublicReactions({ send, view, disabled }: {
    send: Send;
    view: GameView;
    disabled: boolean;
}) {
    function handleReactionChoice(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "reaction_choice", ability: "klutz", targets: [String(data.get("target"))] }); }
    function handleTravelerAction(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "traveler_action", targetId: String(data.get("target") ?? ""), targets: ["first", "second"].map((key) => String(data.get(key) ?? "")).filter(Boolean), yes: data.get("yes") === "on" }); }
    return (<details><summary>Публичные и отложенные способности</summary>
      <form onSubmit={handleReactionChoice}><label>Публичный выбор Олуха после смерти<PlayerSelect view={view} name="target" disabled={disabled}/></label><Button disabled={disabled}>Сохранить выбор Олуха</Button></form>
      <form onSubmit={handleTravelerAction}><Text>Дневная способность вашего Странника: Матрона выбирает две цели; Стрелок и Мясник — одну основную цель; Судья отмечает решение о казни. Заявка не проверяет скрытые условия способности.</Text><label>Основная цель<PlayerSelect view={view} name="target" disabled={disabled} optional/></label><label>Первая цель Матроны<PlayerSelect view={view} name="first" disabled={disabled} optional/></label><label>Вторая цель Матроны<PlayerSelect view={view} name="second" disabled={disabled} optional/></label><label className="check"><Input type="checkbox" name="yes" disabled={disabled}/>Подтвердить решение</label><Button disabled={disabled}>Заявить дневную способность Странника</Button></form>
    </details>);
}
