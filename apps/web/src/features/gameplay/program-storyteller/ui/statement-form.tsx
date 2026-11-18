import { playableRoles } from "@/entities/role";
import type { GameStatement, GameView } from "@/shared/api";
import { Button, Input, Select, Text, Textarea } from "@/shared/ui";
import type { ChangeEvent, SubmitEvent } from "react";
import { useState } from "react";
import { Send } from "../model/types";
import { PlayerSelect } from "./player-select";
export function StatementForm({ send, disabled, day, view }: {
    send: Send;
    disabled: boolean;
    day: boolean;
    view: GameView;
}) {
    const [kind, setKind] = useState<GameStatement["kind"]>("role");
    const [purpose, setPurpose] = useState("voice_claim");
    function handleVoiceClaim(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const statement: GameStatement = { kind, playerId: String(data.get("player")), value: String(data.get("value")), not: data.get("not") === "on" }; const text = String(data.get("text") ?? ""); send(purpose === "voice_claim" ? { kind: "voice_claim", text, statements: [statement] } : purpose === "gossip" ? { kind: "gossip", text: text || "Формализованная сплетня", statements: [statement] } : { kind: "ability", role: purpose, text, statements: purpose === "artist" ? [statement] : [] }); }
    function handlePurpose(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setPurpose(event.target.value); }
    function handleKind(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setKind(event.target.value as GameStatement["kind"]); }
    function handleRuleQuery() { return send({ kind: "rule_query" }); }
    return (<details><summary>Зафиксировать голосовое заявление или задать проверяемый вопрос</summary>
      <Text>Свободный текст поясняет формулировку. Истинность вычисляется только по полям конструктора и выдаётся адресно, если это предусмотрено способностью. Неизвестный вопрос Художника или сплетня без проверяемого утверждения сохраняют партию на паузе.</Text>
      <form onSubmit={handleVoiceClaim}>
        <label>Назначение<Select value={purpose} onChange={handlePurpose} disabled={disabled}><option value="voice_claim">Моё заявление из внешнего голоса</option>{day && <><option value="artist">Вопрос Художника</option><option value="savant">Запрос двух утверждений Учёного</option><option value="gossip">Публичная сплетня</option></>}</Select></label>
        {purpose !== "savant" && <><label>Игрок<PlayerSelect view={view} name="player" disabled={disabled}/></label><label>Проверяемый признак<Select value={kind} onChange={handleKind} disabled={disabled}><option value="role">Настоящая роль</option><option value="alignment">Сторона</option><option value="alive">Фактически жив</option><option value="executed">Казнён сегодня</option></Select></label>
          <label>Значение<Select name="value" key={kind} disabled={disabled}>{kind === "role" ? playableRoles.map((r) => <option key={r.id} value={r.id}>{r.nameRu}</option>) : kind === "alignment" ? <><option value="good">Добро</option><option value="evil">Зло</option></> : <><option value="true">Да</option><option value="false">Нет</option></>}</Select></label><label className="check"><Input name="not" type="checkbox" disabled={disabled}/>Неверно, что это утверждение истинно</label></>}
        <label>Заявление или пояснение<Textarea name="text" maxLength={2000} required={purpose === "voice_claim"} disabled={disabled}/></label><Button disabled={disabled || (!!view.winner && purpose !== "voice_claim")}>Сохранить формулировку</Button>
      </form>
      <Button disabled={disabled} onClick={handleRuleQuery}>Показать общую трактовку без проверки секретов</Button>
    </details>);
}
