import { travelerRoles } from "@/entities/role";
import type { GameAssignment,GameGrimoire,GameView,Script } from "@/shared/api";
import { Button,Heading4,Select,Text } from "@/shared/ui";
import { useState,type FormEvent } from "react";
import { values } from "../lib/helpers";
import { Send } from "../model/types";
import { PlayerOptions } from "./player-options";
import { RoleAssignment } from "./role-assignment";
import { RoleOptions } from "./role-options";

export function Setup({ view, grimoire, script, disabled, send, submitLabel = "Сохранить состав и секреты" }: { view: GameView; grimoire: GameGrimoire; script: Script; disabled: boolean; send: Send; submitLabel?: string }) {
  const [roles, setRoles] = useState<Record<string, string>>(() => Object.fromEntries(grimoire.players.map((p) => [p.id, p.role])));
  function configure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const assignments: GameAssignment[] = view.players.map((p) => ({ playerId: p.id, role: roles[p.id], ...(travelerRoles.some((r) => r.id === roles[p.id]) ? { alignment: String(data.get(`alignment:${p.id}`)) as "good" | "evil" } : {}), ...(["drunk", "lunatic"].includes(roles[p.id]) ? { shownRole: String(data.get(`shown:${p.id}`)) } : {}) }));
    send({ kind: "configure", assignments, bluffs: values(data, ["bluff1", "bluff2", "bluff3"]), redHerring: String(data.get("redHerring")) });
  }
  return <form className="game-setup" onSubmit={configure}><Heading4>Состав партии</Heading4><Text>Назначьте неповторяющиеся роли с подходящим для числа игроков составом. Сервер проверяет таблицу числа игроков и поправки выбранных персонажей. Обычных игроков — 5–15, со Странниками — до 20. Пьянице показывается отсутствующий Горожанин, Безумцу — Демон.</Text>
    {view.players.map((p) => <RoleAssignment key={p.id} p={p} roles={roles} disabled={disabled} setRoles={setRoles} script={script} grimoire={grimoire} />)}
    <div className="game-grid">{[1, 2, 3].map((n) => <label key={n}>Блеф Демона {n}<Select name={`bluff${n}`} defaultValue={grimoire.bluffs?.[n - 1] ?? ""} required disabled={disabled}><RoleOptions optional good script={script} /></Select></label>)}</div>
    <label>Ложная цель для Гадалки (добрый игрок)<Select name="redHerring" defaultValue={grimoire.redHerring || ""} disabled={disabled}><PlayerOptions view={view} optional /></Select></label><Text className="field-help">Укажите цель, если в составе есть Гадалка или Пьяница с показанной ролью Гадалки.</Text><Button disabled={disabled}>{submitLabel}</Button>
  </form>;
}
