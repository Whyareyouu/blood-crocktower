import type { GameAssignment, GameView } from "@/shared/api";
import { Button, Heading4, Select, Text, Textarea } from "@/shared/ui";
import type { SubmitEvent } from "react";
import { Send } from "../model/types";
import { PlayerOptions } from "./player-options";
import { RoleOptions } from "./role-options";
export function PublicAbilities({ view, disabled, send }: {
    view: GameView;
    disabled: boolean;
    send: Send;
}) {
    function handleDonateVote(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); send({ kind: "donate_vote", targetId: String(new FormData(event.currentTarget).get("target")) }); }
    function handleDuchessVisit() { return send({ kind: "duchess_visit", yes: true }); }
    function handleCancelDuchessVisit() { return send({ kind: "duchess_visit", yes: false }); }
    function handleGossip(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "gossip", text: String(data.get("text")) }); }
    function handleMoonchild(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); send({ kind: "moonchild", targetId: String(new FormData(event.currentTarget).get("target")) }); }
    function handleAbility(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "ability", role: String(data.get("role")), text: String(data.get("text")) }); }
    function handleJuggle(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const assignments: GameAssignment[] = [1, 2, 3, 4, 5].flatMap((n) => { const playerId = String(data.get(`juggle-player-${n}`) ?? ""); const role = String(data.get(`juggle-role-${n}`) ?? ""); return playerId && role ? [{ playerId, role }] : []; }); send({ kind: "juggle", assignments }); }
    return <details><summary>Заявления и особые дневные действия</summary><Text className="field-help">Формы одинаковы для всех персонажей. Публичное заявление не подтверждает вашу настоящую способность.</Text>
    {view.players.some((p) => p.travelerRole === "beggar" && !p.exiled) && <form onSubmit={handleDonateVote}><label>Передать свой посмертный голос Нищему<Select name="target" required disabled={disabled}>{view.players.filter((p) => p.travelerRole === "beggar" && !p.exiled).map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}</Select></label><Button disabled={disabled}>Передать оставшийся посмертный голос</Button></form>}
    {view.fabled?.includes("duchess") && <div className="toolbar"><Button disabled={disabled} onClick={handleDuchessVisit}>Посетить Герцогиню</Button><Button disabled={disabled} onClick={handleCancelDuchessVisit}>Отменить визит к Герцогине</Button></div>}
    <form onSubmit={handleGossip}><label>Публичная сплетня<Textarea name="text" required maxLength={2000} disabled={disabled}/></label><Button disabled={disabled}>Заявить сплетню</Button></form>
    <form onSubmit={handleMoonchild}><label>Публичный выбор Лунного дитя<Select name="target" disabled={disabled} required><PlayerOptions view={view}/></Select></label><Button disabled={disabled}>Объявить выбор</Button></form>
    <form onSubmit={handleAbility}><label>Приватное обращение<Select name="role" disabled={disabled}><option value="artist">Вопрос Художника</option><option value="savant">Два утверждения Учёного</option></Select></label><label>Вопрос или пояснение<Textarea name="text" maxLength={2000} rows={2} disabled={disabled}/></label><Button disabled={disabled}>Передать Рассказчику</Button></form>
    <form onSubmit={handleJuggle}><Heading4>Публичное жонглирование: до пяти пар</Heading4>{[1, 2, 3, 4, 5].map((n) => <div className="game-grid" key={n}><label>Игрок {n}<Select name={`juggle-player-${n}`} disabled={disabled}><PlayerOptions view={view} optional/></Select></label><label>Предполагаемая роль {n}<Select name={`juggle-role-${n}`} disabled={disabled}><RoleOptions optional/></Select></label></div>)}<Button disabled={disabled}>Объявить жонглирование</Button></form>
  </details>;
}
